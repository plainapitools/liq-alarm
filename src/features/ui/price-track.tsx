import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Defs, G, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg'

import type { CrowdLevel, Position } from '@/features/liq/api'
import { px, usd } from '@/features/liq/risk'
import { C } from './kit'

const PAD = 14
export const CROWD = '#E0873A' // muted amber: other traders' liquidations
const Y = 84 // track centre
const H = 156

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

type Bar = { usd: number; x: number }

/** Dot that slides from the liquidation line to the current price when the card shows up. */
function NowDot({ xl, xm, y }: { xl: number; xm: number; y: number }) {
  const t = useSharedValue(0)
  useEffect(() => {
    t.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) })
  }, [t])
  const props = useAnimatedProps(() => ({ cx: xl + (xm - xl) * t.value }))
  return <AnimatedCircle animatedProps={props} cy={y} fill={C.text} r={7} stroke={C.card} strokeWidth={3} />
}

/**
 * One price axis (low price left, high price right).
 * Slate track. Red fades in only between "Now" and the liquidation line.
 * Amber bars above the track = other traders' liquidations (taller = more $, bars within 8 px merge).
 * Dashed line = the worst 24h move in the risky direction (real 30-day hourly candles). If it sits past the
 * red line, a normal bad day reaches liquidation, and a "Past liq" chip says so.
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
  const past = end != null && (long ? end < p.liqPrice : end > p.liqPrice)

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
  const liqText = `Liq ${px(p.liqPrice)}`
  const nowText = `Now ${px(p.markPrice)}`
  const leftText = left ? liqText : nowText
  const rightText = left ? nowText : liqText
  const cw = 8.4
  const pinned = Math.min(xl, xm) + leftText.length * cw + 10 > Math.max(xl, xm) - rightText.length * cw
  const lx = pinned ? 2 : Math.max(2, Math.min(xl, xm))
  const rx = pinned ? w - 2 : Math.min(w - 2, Math.max(xl, xm))
  const labelX = clampMid(xe, 52)
  const chipX = Math.min(w - 34, labelX + 52 + 8 + 32)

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
            <Rect fill={CROWD} fillOpacity={0.9} height={barH(b.usd)} key={b.x} rx={3} width={6} x={b.x - 3} y={Y - 8 - barH(b.usd)} />
          ))}
          {big ? (
            <SvgText fill={CROWD} fontSize={12} fontWeight="700" textAnchor="middle" x={clampMid(big.x, 30)} y={Y - 14 - barH(big.usd)}>
              {`${usd(big.usd)} crowd`}
            </SvgText>
          ) : null}
          {/* worst 24h move */}
          {end != null ? (
            <G>
              <Line stroke={C.text} strokeDasharray="4 4" strokeWidth={3} x1={xe} x2={xe} y1={18} y2={Y + 18} />
              <SvgText fill={C.text} fontSize={12} fontWeight="700" textAnchor="middle" x={labelX} y={11}>
                {dashLabel}
              </SvgText>
            </G>
          ) : null}
          {/* liquidation + now */}
          <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={xl} x2={xl} y1={Y - 16} y2={Y + 16} />
          {past ? (
            <G>
              <Rect fill={C.red} height={20} rx={10} width={64} x={chipX - 32} y={-1} />
              <SvgText fill="#fff" fontSize={12} fontWeight="800" textAnchor="middle" x={chipX} y={13}>
                Past liq
              </SvgText>
            </G>
          ) : null}
          <NowDot xl={xl} xm={xm} y={Y} />
          <SvgText fill={left ? C.red : C.text} fontSize={15} fontWeight="800" textAnchor="start" x={lx} y={Y + 42}>
            {leftText}
          </SvgText>
          <SvgText fill={left ? C.text : C.red} fontSize={15} fontWeight="800" textAnchor="end" x={rx} y={Y + 42}>
            {rightText}
          </SvgText>
          <SvgText fill={C.muted} fontSize={12} fontWeight="600" textAnchor="middle" x={w / 2} y={Y + 62}>
            {long ? '← price falls' : 'price rises →'}
          </SvgText>
        </Svg>
      ) : (
        <View style={{ height: H }} />
      )}
    </View>
  )
}

/** Small version for the collapsed card: bar, red zone, liq tick, now dot and the two prices. */
export function MiniTrack({ p }: { p: Position }) {
  const [w, setW] = useState(0)
  const lo = Math.min(p.markPrice, p.liqPrice)
  const hi = Math.max(p.markPrice, p.liqPrice)
  const x = (v: number) => PAD / 2 + ((v - lo) / Math.max(hi - lo, 1e-9)) * Math.max(w - PAD, 1)
  const xm = x(p.markPrice)
  const xl = x(p.liqPrice)
  const left = xl < xm
  const txt = (k: string, v: number, c: string) => (
    <Text style={{ color: c, fontSize: 13, fontWeight: '700' }}>{`${k} ${px(v)}`}</Text>
  )
  return (
    <View style={{ gap: 6 }}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? (
          <Svg height={22} width={w}>
            <Defs>
              <LinearGradient gradientUnits="userSpaceOnUse" id="mini" x1={xm} x2={xl} y1={0} y2={0}>
                <Stop offset="0" stopColor={C.red} stopOpacity={0} />
                <Stop offset="1" stopColor={C.red} stopOpacity={0.75} />
              </LinearGradient>
            </Defs>
            <Rect fill="#2A3347" height={6} rx={3} width={w - PAD} x={PAD / 2} y={8} />
            <Rect fill="url(#mini)" height={6} width={Math.max(Math.abs(xm - xl), 1)} x={Math.min(xm, xl)} y={8} />
            <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={xl} x2={xl} y1={2} y2={20} />
            <Circle cx={xm} cy={11} fill={C.text} r={6} stroke={C.card} strokeWidth={3} />
          </Svg>
        ) : (
          <View style={{ height: 22 }} />
        )}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {left ? txt('Liq', p.liqPrice, C.red) : txt('Now', p.markPrice, C.text)}
        {left ? txt('Now', p.markPrice, C.text) : txt('Liq', p.liqPrice, C.red)}
      </View>
    </View>
  )
}
