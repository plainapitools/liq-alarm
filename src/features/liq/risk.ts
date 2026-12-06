import type { Crowd, CrowdLevel, Market, Position } from './api'

export const riskColor = (distancePct: number, threshold: number) =>
  distancePct < Math.min(5, threshold) ? '#EF4444' : distancePct < threshold ? '#F59E0B' : '#22C55E'

export const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`
export const px = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 4 : 2 })}`

type Candle = { t: number; o: number; h: number; l: number; c: number }

// Real worst moves in the risky direction over the 30-day hourly candles (1h, and any rolling 24 candles).
export function worstMoves(p: Position, m: Market) {
  const cs = m.hourly as Candle[]
  const long = p.side === 'long'
  const mv = (from: number, to: number) => {
    const w = cs.slice(from, to)
    const o = w[0].o
    return long ? (o - Math.min(...w.map((c) => c.l))) / o : (Math.max(...w.map((c) => c.h)) - o) / o
  }
  let h1 = 0
  let h24 = 0
  for (let i = 0; i < cs.length; i++) {
    h1 = Math.max(h1, mv(i, i + 1))
    if (i + 24 <= cs.length) h24 = Math.max(h24, mv(i, i + 24))
  }
  return { h1: h1 * 100, h24: h24 * 100 }
}

export function badHourText(p: Position, m: Market) {
  if (p.distancePct > 10 && m.hourly.length >= 24) {
    const w = worstMoves(p, m)
    const word = p.side === 'long' ? 'drop' : 'rise'
    return `Worst 1-hour ${word} in 30 days: ${w.h1.toFixed(1)}%. Worst 24-hour ${word}: ${w.h24.toFixed(1)}%. Your liquidation is ${p.distancePct.toFixed(1)}% away.`
  }
  // Fraction of 1h candles (last 30 days) that moved at least the nearest bucket at or below the distance.
  const buckets = [1, 2, 3, 5, 10] as const
  const dir = m.badHourDirectional[p.side === 'long' ? 'down' : 'up']
  const b = [...buckets].reverse().find((x) => x <= p.distancePct) ?? 1
  const f = dir[`p${b}`]
  const hours = m.hourly.length || 720
  const times = Math.round(f * hours)
  const verb = p.side === 'long' ? 'fell' : 'rose'
  const near = p.distancePct < 1 ? ' Yours is closer than that.' : ''
  return `In the last 30 days ${p.market} ${verb} ${b}%+ within one hour ${times} times (${(f * 100).toFixed(1)}% of hours).${near}`
}

// Other traders' clusters of the same side between mark and your liq price.
export function crowdBetween(p: Position, c: Crowd): CrowdLevel[] {
  const [lo, hi] = p.side === 'long' ? [p.liqPrice, p.markPrice] : [p.markPrice, p.liqPrice]
  return c.levels
    .filter((l) => l.side === p.side && l.price > lo && l.price < hi)
    .sort((a, b) => b.usd - a.usd)
    .slice(0, 4)
    .sort((a, b) => Math.abs(a.distancePct) - Math.abs(b.distancePct))
}

export const crowdSentence = (p: Position, l: CrowdLevel) =>
  `${usd(l.usd)} of ${l.side}s get liquidated at ${px(l.price)}, before yours at ${px(p.liqPrice)}`

// CoinGecko /derivatives, top 5 perps by open interest. Positive funding = longs pay shorts.
export function fundingText(p: Position, m: Market) {
  const c = m.perpsCrowd
  if (!c) return null
  const f = c.fundingPct
  const crowded = f > 0.002 ? 'longs crowded' : f < -0.002 ? 'shorts crowded' : 'balanced'
  const mine = (f > 0.002 && p.side === 'long') || (f < -0.002 && p.side === 'short') ? ' Your side is the crowded one.' : ''
  return `Funding across top CEX ${p.market} perps: ${f >= 0 ? '+' : ''}${f.toFixed(4)}% per period, ${crowded}. Open interest ${usd(c.openInterestUsd)}.${mine}`
}
