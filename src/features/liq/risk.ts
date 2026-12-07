import type { Crowd, CrowdLevel, Market, Position } from './api'

export const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`
export const px = (n: number) => `$${n.toLocaleString('en-US', { maximumFractionDigits: n < 10 ? 4 : 2, minimumFractionDigits: 2 })}`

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

/** The one rounding for every distance-to-liquidation number on every screen. */
export const pct = (n: number) => `${n.toFixed(1)}%`

const GREY = '#9CA3AF'

/** Four risk tiers, used for colour and words on every screen. */
export const TIERS = {
  critical: { color: '#EF4444', label: 'CRITICAL' },
  low: { color: '#22C55E', label: 'SAFE' },
  none: { color: GREY, label: '' },
  risk: { color: '#F97316', label: 'AT RISK' },
  watch: { color: '#EAB308', label: 'WATCH' },
} as const
export type Tier = keyof typeof TIERS

/** Tier, colour and sentences from the real worst 1h / 24h moves (30 days) vs the distance. Colour and text come from the same rule. */
export function riskInfo(p: Position, m?: Market | null) {
  const d = p.distancePct
  const make = (level: Tier, h24: number | null, note: string, short: string) => ({ color: TIERS[level].color, h24, level, note, short })
  if (!m || m.hourly.length < 24) return make('none', null, '', '')
  const w = worstMoves(p, m)
  const verb = p.side === 'long' ? 'fell' : 'rose'
  const word = p.side === 'long' ? 'drop' : 'rise'
  const lead = `In the last 30 days ${p.market} ${verb} ${w.h24.toFixed(1)}% within 24 hours. Your liquidation is ${pct(d)} away`
  const h24 = w.h24
  const gone = `A ${w.h24.toFixed(1)}% 24h ${word} happened this month. It would have liquidated you.`
  if (d < 5 || d < 0.6 * w.h24) return make('critical', h24, `${lead}, so a move like that would have liquidated you, with room to spare.`, gone)
  if (d < w.h24) return make('risk', h24, `${lead}, so a move like that would have liquidated you.`, gone)
  if (d < 30 && (d < 2 * w.h24 || d < 3 * w.h1))
    return make('watch', h24, `${lead}, so you would have survived, but with less than 2x room (worst 1-hour move ${w.h1.toFixed(1)}%).`, `You would have survived the worst 24h ${word}, but with under 2x room.`)
  return make('low', h24, `${lead}, so you would have survived with more than 2x room to spare.`, `You would have survived the worst 24h ${word} with over 2x room.`)
}

export function badHourText(p: Position, m: Market) {
  if (p.distancePct > 10 && m.hourly.length >= 24) {
    const w = worstMoves(p, m)
    const word = p.side === 'long' ? 'drop' : 'rise'
    return `Worst 1-hour ${word} in 30 days: ${w.h1.toFixed(1)}%. Worst 24-hour ${word}: ${w.h24.toFixed(1)}%.`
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
    .sort((a, b) => Math.abs(a.price - p.markPrice) - Math.abs(b.price - p.markPrice))
}

export const crowdSentence = (_p: Position, l: CrowdLevel) =>
  `${usd(l.usd)} of ${l.side}s liquidate at ${px(l.price)}`

// Age of the crowd snapshot, in plain words.
export function snapshotAge(at?: number) {
  if (!at) return null
  const min = Math.max(0, Math.round((Date.now() - at) / 60000))
  const ago = min < 90 ? `${min} min ago` : `${Math.round(min / 60)} h ago`
  return min > 180 ? `Crowd data is old: from ${ago}. Treat it as a rough guide.` : `Crowd data from ${ago}.`
}

// The 3 biggest clusters on this position's side for the market.
export const topCrowd = (p: Position, c: Crowd) => c.levels.filter((l) => l.side === p.side).sort((a, b) => b.usd - a.usd).slice(0, 3)

// CoinGecko /derivatives, top 5 perps by open interest, open-interest weighted. Positive funding = longs pay shorts.
// CoinGecko gives no funding interval per venue, so the number is "per funding period" (mostly 8h), not normalized.
export function fundingText(p: Position, m: Market) {
  const c = m.perpsCrowd
  if (!c) return null
  const f = c.fundingPct
  const st = c.fundingState ?? (f > 0.03 ? 'longs' : f < -0.01 ? 'shorts' : 'neutral')
  const label = st === 'longs' ? 'longs crowded' : st === 'shorts' ? 'shorts crowded' : 'near neutral'
  const mine = (st === 'longs' && p.side === 'long') || (st === 'shorts' && p.side === 'short') ? ' Your side is the crowded one.' : ''
  return `Funding across top CEX ${p.market} perps: ${f >= 0 ? '+' : ''}${f.toFixed(4)}% per funding period (venues differ), ${label}. Open interest ${usd(c.openInterestUsd)}.${mine}`
}
