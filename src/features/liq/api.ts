// Deployed backend. Dev override: EXPO_PUBLIC_API_BASE=http://localhost:3000 (emulator: `adb reverse tcp:3000 tcp:3000`).
export const API_BASE = process.env.EXPO_PUBLIC_API_BASE ?? 'https://liq-alarm-api.vercel.app'

export type Side = 'long' | 'short'
export type Position = {
  pubkey: string
  market: 'SOL' | 'ETH' | 'BTC'
  side: Side
  sizeUsd: number
  collateralUsd: number
  leverage: number
  entryPrice: number
  markPrice: number
  liqPrice: number
  distancePct: number
  pnlUsd: number
}
type Buckets = { p1: number; p2: number; p3: number; p5: number; p10: number }
export type Market = {
  symbol: string
  price: number
  change24h: number
  hourly: unknown[]
  badHour: Buckets
  badHourDirectional: { down: Buckets; up: Buckets }
  perpsCrowd?: { openInterestUsd: number; fundingPct: number; fundingState?: 'longs' | 'shorts' | 'neutral'; venues: unknown[] } | null
}
export type CrowdLevel = { price: number; usd: number; side: Side; distancePct: number }
export type Crowd = { symbol: string; price: number; levels: CrowdLevel[]; snapshotAt?: number }

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  // Give up after 8 s so an offline phone shows the offline banner quickly instead of spinning.
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 8000)
  const res = await fetch(API_BASE + path, { ...init, signal: ctl.signal }).finally(() => clearTimeout(timer))
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body?.error ?? `Backend ${res.status}`)
  return body as T
}

export const getPositions = (owner: string) =>
  call<{ positions: Position[]; updatedAt: number }>(`/api/positions?owner=${owner}`)
export const getMarket = (symbol: string) => call<Market>(`/api/market?symbol=${symbol}`)
export const getCrowd = (symbol: string) => call<Crowd>(`/api/crowd?symbol=${symbol}`)
export const verifyArm = (address: string, message: string, signature: string) =>
  call<{ ok: boolean }>('/api/arm', {
    body: JSON.stringify({ address, message, signature }),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
export const buildDecrease = (p: Position, fraction: number) =>
  call<{ tx: string; summary?: unknown }>('/api/tx/decrease', {
    body: JSON.stringify(
      fraction >= 1
        ? { positionPubkey: p.pubkey, entirePosition: true }
        : { positionPubkey: p.pubkey, sizeUsdDelta: Math.round(p.sizeUsd * fraction * 1e6) / 1e6 },
    ),
    headers: { 'content-type': 'application/json' },
    method: 'POST',
  })
