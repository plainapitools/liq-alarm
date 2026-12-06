import { useEffect, useState } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Modal, Pressable, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Defs, G, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg'

import type { CrowdLevel, Position } from '@/features/liq/api'
import { px, usd } from '@/features/liq/risk'
import { C, NUM } from './kit'

const PAD = 14
const PADC = 40 // chart inset so edge labels have room
export const CROWD = '#FFB05C' // other traders' liquidations
const Y = 110 // track centre
const H = 164

const HELP: [string, string][] = [
  ['dot', 'White dot: the price now. Left is lower, right is higher.'],
  ['tick', 'Red tick: the price where you get liquidated.'],
  ['bar', 'Orange bar: other traders liquidated at that price. Taller means more dollars.'],
  ['dash', 'Dashed line: the worst 24 hour move this month. If it passes the red tick, a normal bad day reaches liquidation.'],
]

const AnimatedCircle = Animated.createAnimatedComponent(Circle)

type Bar = { price: number; usd: number; x: number }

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
 * One price axis (low price left, high price right). Every marker is labelled where it sits:
 * "Liq $x" at the red tick, "Now $x" at the dot, "Worst day -x%" at the dashed line (a red "Past liq" chip if it crosses
 * the tick), "$x liq" over the two biggest crowd bars (other traders liquidated at that price).
 */
export function PriceTrack({ levels, p, worst24 }: { color?: string; levels: CrowdLevel[]; p: Position; worst24: number | null }) {
  const [w, setW] = useState(0)
  const [help, setHelp] = useState(false)
  const long = p.side === 'long'
  const end = worst24 == null ? null : p.markPrice * (long ? 1 - worst24 / 100 : 1 + worst24 / 100)
  const all = [p.markPrice, p.liqPrice, ...(end == null ? [] : [end])]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const x = (v: number) => PADC + ((v - lo) / Math.max(hi - lo, 1e-9)) * Math.max(w - 2 * PADC, 1)
  const xm = x(p.markPrice)
  const xl = x(p.liqPrice)
  const xe = end == null ? xm : x(end)
  const past = end != null && (long ? end < p.liqPrice : end > p.liqPrice)

  // merge crowd levels that would touch (within 14px)
  const bars: Bar[] = []
  for (const l of [...levels].sort((a, b) => x(a.price) - x(b.price))) {
    const lx = x(l.price)
    const last = bars[bars.length - 1]
    if (last && lx - last.x < 14) {
      const t = last.usd + l.usd
      last.x = (last.x * last.usd + lx * l.usd) / t
      last.price = (last.price * last.usd + l.price * l.usd) / t
      last.usd = t
    } else bars.push({ price: l.price, usd: l.usd, x: lx })
  }
  const maxUsd = Math.max(1, ...bars.map((b) => b.usd))
  const tops = [...bars].sort((a, b) => b.usd - a.usd).slice(0, 2).sort((a, b) => a.x - b.x)
  const barH = (u: number) => 10 + 22 * Math.sqrt(u / maxUsd)
  const textW = (t: string, size: number) => t.length * size * 0.5

  // crowd labels: pick the first spot (centred, then right of the bar, then left) that stays inside the chart,
  // misses the dashed line and misses the other label; if none fits, skip the label
  const taken: [number, number][] = end != null ? [[xe - 6, xe + 6]] : []
  const crowd = tops.flatMap((b) => {
    const text = `${usd(b.usd)} liq`
    const lw = Math.max(textW(text, 13) + 6, textW(px(b.price), 11))
    const spots: [number, 'middle' | 'start' | 'end'][] = [
      [b.x - lw / 2, 'middle'],
      [b.x - 4, 'start'],
      [b.x + 4 - lw, 'end'],
    ]
    for (const [x0, anchor] of spots) {
      if (x0 < 2 || x0 + lw > w - 2) continue
      if (taken.some(([a, c]) => x0 < c && x0 + lw > a)) continue
      taken.push([x0, x0 + lw])
      return [{ anchor, b, text, tx: anchor === 'middle' ? b.x : anchor === 'start' ? b.x - 4 : b.x + 4 }]
    }
    return []
  })

  // price labels under the rail, each centred on its marker; if they would touch, push them apart; clamp to the edges
  const liqText = `Liq ${px(p.liqPrice)}`
  const nowText = `Now ${px(p.markPrice)}`
  const lwL = textW(liqText, 15) / 2 + 2
  const lwN = textW(nowText, 15) / 2 + 2
  const clamp = (v: number, half: number) => Math.min(w - half, Math.max(half, v))
  let cl = clamp(xl, lwL)
  let cn = clamp(xm, lwN)
  const gap = 10
  if (xl <= xm ? cn - lwN - (cl + lwL) < gap : cl - lwL - (cn + lwN) < gap) {
    // too close: Liq goes to its own side of the pair
    if (xl <= xm) {
      cl = clamp(Math.min(cl, cn - lwN - gap - lwL), lwL)
      cn = clamp(Math.max(cn, cl + lwL + gap + lwN), lwN)
    } else {
      cl = clamp(Math.max(cl, cn + lwN + gap + lwL), lwL)
      cn = clamp(Math.min(cn, cl - lwL - gap - lwN), lwN)
    }
  }
  const worstText = `Worst day ${long ? '-' : '+'}${worst24?.toFixed(1)}%`
  const worstRight = xe < w / 2 // label runs to the right of the line when the line is on the left half
  const chipW = 62
  const wx = worstRight ? xe + 8 : xe - 8
  const chipX = worstRight ? wx + textW(worstText, 13) + 8 : wx - textW(worstText, 13) - 8 - chipW

  return (
    <View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w > 0 ? (
          <Svg height={H} width={w}>
            <Defs>
              <LinearGradient gradientUnits="userSpaceOnUse" id="fade" x1={xm} x2={xl} y1={0} y2={0}>
                <Stop offset="0" stopColor={C.red} stopOpacity={0} />
                <Stop offset="1" stopColor={C.red} stopOpacity={0.8} />
              </LinearGradient>
            </Defs>
            <Rect fill="#2A3347" height={6} rx={3} width={w - 2 * PADC} x={PADC} y={Y - 3} />
            <Rect fill="url(#fade)" height={6} width={Math.max(Math.abs(xm - xl), 1)} x={Math.min(xm, xl)} y={Y - 3} />
            {bars.map((b) => (
              <Rect fill={CROWD} fillOpacity={0.95} height={barH(b.usd)} key={b.x} rx={3} width={6} x={b.x - 3} y={Y - 8 - barH(b.usd)} />
            ))}
            {crowd.map(({ anchor, b, text, tx }) => {
              const top = Y - 8 - barH(b.usd)
              return (
                <G key={`t${b.x}`}>
                  <SvgText fill={CROWD} fontSize={13} fontWeight="800" textAnchor={anchor} x={tx} y={top - 19}>
                    {text}
                  </SvgText>
                  <SvgText fill="#FFD2A1" fontSize={11} textAnchor={anchor} x={tx} y={top - 6}>
                    {px(b.price)}
                  </SvgText>
                </G>
              )
            })}
            {end != null ? (
              <G>
                <Line stroke={C.text} strokeDasharray="5 4" strokeWidth={3} x1={xe} x2={xe} y1={8} y2={Y + 18} />
                <SvgText fill={C.text} fontSize={13} fontWeight="800" textAnchor={worstRight ? 'start' : 'end'} x={wx} y={19}>
                  {worstText}
                </SvgText>
                {past ? (
                  <G>
                    <Rect fill={C.red} height={20} rx={10} width={chipW} x={chipX} y={5} />
                    <SvgText fill="#fff" fontSize={12} fontWeight="800" textAnchor="middle" x={chipX + chipW / 2} y={19}>
                      Past liq
                    </SvgText>
                  </G>
                ) : null}
              </G>
            ) : null}
            <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={xl} x2={xl} y1={Y - 16} y2={Y + 16} />
            <NowDot xl={xl} xm={xm} y={Y} />
            <SvgText fill={C.red} fontSize={15} fontWeight="800" textAnchor="middle" x={cl} y={Y + 42}>
              {liqText}
            </SvgText>
            <SvgText fill={C.text} fontSize={15} fontWeight="800" textAnchor="middle" x={cn} y={Y + 42}>
              {nowText}
            </SvgText>
          </Svg>
        ) : (
          <View style={{ height: H }} />
        )}
      </View>
      <Pressable accessibilityLabel="How to read this chart" accessibilityRole="button" hitSlop={8} onPress={() => setHelp(true)} style={{ alignItems: 'center', alignSelf: 'flex-end', flexDirection: 'row', gap: 6, minHeight: 36 }}>
        <Text style={{ color: C.accent, fontSize: 13, fontWeight: '700' }}>How to read this</Text>
        <Ionicons color={C.accent} name="help-circle-outline" size={20} />
      </Pressable>
      <Modal animationType="fade" onRequestClose={() => setHelp(false)} statusBarTranslucent transparent visible={help}>
        <Pressable onPress={() => setHelp(false)} style={{ backgroundColor: '#000A', flex: 1, justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: C.card, borderRadius: 20, gap: 16, padding: 20 }}>
            <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>How to read this</Text>
            {HELP.map(([g, t]) => (
              <View key={g} style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
                <Svg height={28} width={28}>
                  {g === 'dot' ? <Circle cx={14} cy={14} fill={C.text} r={7} /> : null}
                  {g === 'tick' ? <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={14} x2={14} y1={3} y2={25} /> : null}
                  {g === 'bar' ? <Rect fill={CROWD} height={22} rx={3} width={7} x={10} y={3} /> : null}
                  {g === 'dash' ? <Line stroke={C.text} strokeDasharray="5 4" strokeWidth={3} x1={14} x2={14} y1={2} y2={26} /> : null}
                </Svg>
                <Text style={{ color: C.text, flex: 1, fontSize: 15, lineHeight: 21 }}>{t}</Text>
              </View>
            ))}
            <Text style={{ color: C.accent, fontSize: 15, fontWeight: '700', paddingTop: 4, textAlign: 'center' }}>Got it</Text>
          </View>
        </Pressable>
      </Modal>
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
    <Text style={[NUM, { color: c, fontSize: 13, fontWeight: '700' }]}>{`${k} ${px(v)}`}</Text>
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

/** Where an alert at pct% would fire: amber tick between the liquidation price and now. Shows what the threshold means. */
export function AlertTrack({ p, pct }: { p: Position; pct: number }) {
  const [w, setW] = useState(0)
  const long = p.side === 'long'
  const pa = long ? p.liqPrice / (1 - pct / 100) : p.liqPrice / (1 + pct / 100)
  const all = [p.markPrice, p.liqPrice, pa]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const x = (v: number) => PADC + ((v - lo) / Math.max(hi - lo, 1e-9)) * Math.max(w - 2 * PADC, 1)
  const xm = x(p.markPrice)
  const xl = x(p.liqPrice)
  const xa = x(pa)
  const Yr = 44
  const clamp = (v: number, t: string, size: number) => Math.min(w - (t.length * size * 0.5) / 2 - 2, Math.max((t.length * size * 0.5) / 2 + 2, v))
  const alertText = `Alert at ${px(pa)}`
  const liqText = `Liq ${px(p.liqPrice)}`
  const nowText = `Now ${px(p.markPrice)}`
  const cl = clamp(xl, liqText, 14)
  let cn = clamp(xm, nowText, 14)
  const half = (t: string) => (t.length * 14 * 0.5) / 2
  // keep Liq and Now apart when the price is close to liquidation
  if (Math.abs(cn - cl) < half(liqText) + half(nowText) + 8) cn = clamp(cl + (xm >= xl ? 1 : -1) * (half(liqText) + half(nowText) + 8), nowText, 14)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg height={96} width={w}>
          <Rect fill="#2A3347" height={6} rx={3} width={w - 2 * PADC} x={PADC} y={Yr - 3} />
          <Rect fill={C.amber} fillOpacity={0.35} height={6} width={Math.max(Math.abs(xa - xl), 1)} x={Math.min(xa, xl)} y={Yr - 3} />
          <Line stroke={C.amber} strokeLinecap="round" strokeWidth={4} x1={xa} x2={xa} y1={Yr - 14} y2={Yr + 14} />
          <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={xl} x2={xl} y1={Yr - 14} y2={Yr + 14} />
          <Circle cx={xm} cy={Yr} fill={C.text} r={7} stroke={C.card} strokeWidth={3} />
          <SvgText fill={C.amber} fontSize={14} fontWeight="800" textAnchor="middle" x={clamp(xa, alertText, 14)} y={Yr - 24}>
            {alertText}
          </SvgText>
          <SvgText fill={C.red} fontSize={14} fontWeight="800" textAnchor="middle" x={cl} y={Yr + 38}>
            {liqText}
          </SvgText>
          <SvgText fill={C.text} fontSize={14} fontWeight="800" textAnchor="middle" x={cn} y={Yr + 38}>
            {nowText}
          </SvgText>
        </Svg>
      ) : (
        <View style={{ height: 96 }} />
      )}
    </View>
  )
}
