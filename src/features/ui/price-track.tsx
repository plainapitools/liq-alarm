import { useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Defs, G, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg'

import type { CrowdLevel, Position } from '@/features/liq/api'
import { px, usd } from '@/features/liq/risk'
import { C } from './kit'

const PAD = 14
const CYAN = '#5EEAD4'
const Y = 84 // track centre

type Bar = { usd: number; x: number }

/**
 * One price axis (low price left, high price right).
 * Neutral slate track. Red fades in only between "Now" and the liquidation line.
 * Cyan bars above the track = other traders' liquidations (taller = more $, bars within 8 px merge).
 * Dashed line = the worst 24h move in the risky direction (real 30-day hourly candles): if it sits at or past
 * the red line, a normal bad day reaches liquidation.
 */
export function PriceTrack({ color, levels, p, worst24 }: { color: string; levels: CrowdLevel[]; p: Position; worst24: number | null }) {
  const [w, setW] = useState(0)
  const long = p.side === 'long'
  const end = worst24 == null ? null : p.markPrice * (long ? 1 - worst24 / 100 : 1 + worst24 / 100)
  const all = [p.markPrice, p.liqPrice, ...(end == null ? [] : [end])]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const x = (v: number) => PAD + ((v - lo) / Math.max(hi - lo, 1e-9)) * Math.max(w - 2 * PAD, 1)
  const xm = x(p.markPrice)
  const xl = x(p.liqPrice)
  const xe = end == null ? xm : x(end)
  const left = xl < xm

  // merge crowd levels that would touch
  const bars: Bar[] = []
  for (const l of [...levels].sort((a, b) => x(a.price) - x(b.price))) {
    const lx = x(l.price)
    const last = bars[bars.length - 1]
    if (last && lx - last.x < 8) {
      const t = last.usd + l.usd
      last.x = (last.x * last.usd + lx * l.usd) / t
      last.usd = t
    } else bars.push({ usd: l.usd, x: lx })
  }
  const maxUsd = Math.max(1, ...bars.map((b) => b.usd))
  const big = bars.reduce<Bar | null>((a, b) => (!a || b.usd > a.usd ? b : a), null)
  const barH = (u: number) => 10 + 30 * Math.sqrt(u / maxUsd)

  const clampMid = (v: number, half: number) => Math.min(w - half, Math.max(half, v))
  const dashLabel = `Worst 24h ${long ? '-' : '+'}${worst24?.toFixed(1)}%`
  const H = 128
  const liqText = `Liq ${px(p.liqPrice)}`
  const nowText = `Now ${px(p.markPrice)}`
  const leftText = left ? liqText : nowText
  const rightText = left ? nowText : liqText
  const cw = 8.4
  const pinned = Math.min(xl, xm) + leftText.length * cw + 10 > Math.max(xl, xm) - rightText.length * cw
  const lx = pinned ? 2 : Math.max(2, Math.min(xl, xm))
  const rx = pinned ? w - 2 : Math.min(w - 2, Math.max(xl, xm))

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg height={H} width={w}>
          <Defs>
            <LinearGradient gradientUnits="userSpaceOnUse" id="fade" x1={xm} x2={xl} y1={0} y2={0}>
              <Stop offset="0" stopColor={C.red} stopOpacity={0} />
              <Stop offset="1" stopColor={C.red} stopOpacity={0.75} />
            </LinearGradient>
          </Defs>
          <Rect fill="#2A3347" height={6} rx={3} width={w - 2 * PAD} x={PAD} y={Y - 3} />
          <Rect fill="url(#fade)" height={6} width={Math.max(Math.abs(xm - xl), 1)} x={Math.min(xm, xl)} y={Y - 3} />
          {/* crowd liquidations */}
          {bars.map((b) => (
            <Rect fill={CYAN} fillOpacity={0.85} height={barH(b.usd)} key={b.x} rx={3} width={6} x={b.x - 3} y={Y - 8 - barH(b.usd)} />
          ))}
          {big ? (
            <SvgText fill={CYAN} fontSize={12} fontWeight="700" textAnchor="middle" x={clampMid(big.x, 30)} y={Y - 14 - barH(big.usd)}>
              {`${usd(big.usd)} crowd`}
            </SvgText>
          ) : null}
          {/* worst 24h move */}
          {end != null ? (
            <G>
              <Line stroke={color} strokeDasharray="4 4" strokeWidth={2} x1={xe} x2={xe} y1={18} y2={Y + 18} />
              <SvgText fill={color} fontSize={12} fontWeight="700" textAnchor="middle" x={clampMid(xe, 52)} y={11}>
                {dashLabel}
              </SvgText>
            </G>
          ) : null}
          {/* liquidation + now */}
          <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={xl} x2={xl} y1={Y - 16} y2={Y + 16} />
          <Circle cx={xm} cy={Y} fill={C.text} r={7} stroke={C.card} strokeWidth={3} />
          <SvgText fill={left ? C.red : C.text} fontSize={15} fontWeight="800" textAnchor="start" x={lx} y={Y + 42}>
            {leftText}
          </SvgText>
          <SvgText fill={left ? C.text : C.red} fontSize={15} fontWeight="800" textAnchor="end" x={rx} y={Y + 42}>
            {rightText}
          </SvgText>
        </Svg>
      ) : (
        <View style={{ height: H }} />
      )}
    </View>
  )
}
