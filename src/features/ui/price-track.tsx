import { useEffect, useState } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Modal, Pressable, Text, View } from 'react-native'
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { Circle, Defs, G, Line, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg'

import type { CrowdLevel, Position } from '@/features/liq/api'
import { px, usd } from '@/features/liq/risk'
import { C, NUM } from './kit'

const PAD = 14
export const CROWD = '#FFB05C' // other traders' liquidations
const Y = 110 // track centre
const H = 164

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
  const x = (v: number) => PAD + ((v - lo) / Math.max(hi - lo, 1e-9)) * Math.max(w - 2 * PAD, 1)
  const xm = x(p.markPrice)
  const xl = x(p.liqPrice)
  const xe = end == null ? xm : x(end)
  const past = end != null && (long ? end < p.liqPrice : end > p.liqPrice)

  // merge crowd levels that would touch
  const bars: Bar[] = []
  for (const l of [...levels].sort((a, b) => x(a.price) - x(b.price))) {
    const lx = x(l.price)
    const last = bars[bars.length - 1]
    if (last && lx - last.x < 8) {
      const t = last.usd + l.usd
      last.x = (last.x * last.usd + lx * l.usd) / t
      last.price = (last.price * last.usd + l.price * l.usd) / t
      last.usd = t
    } else bars.push({ price: l.price, usd: l.usd, x: lx })
  }
  const maxUsd = Math.max(1, ...bars.map((b) => b.usd))
  const tops = [...bars].sort((a, b) => b.usd - a.usd).slice(0, 2)
  const barH = (u: number) => 10 + 22 * Math.sqrt(u / maxUsd)
  const clampMid = (v: number, half: number) => Math.min(w - half, Math.max(half, v))

  // marker labels sit under the rail; the left marker's label starts at its tick, the right one's ends at its dot
  const liqLeft = xl <= xm
  const liqText = `Liq ${px(p.liqPrice)}`
  const nowText = `Now ${px(p.markPrice)}`
  const worstText = `Worst day ${long ? '-' : '+'}${worst24?.toFixed(1)}%`
  const worstRight = xe < w / 2 // label runs to the right of the line when the line is on the left half
  const chipW = 62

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
            <Rect fill="#2A3347" height={6} rx={3} width={w - 2 * PAD} x={PAD} y={Y - 3} />
            <Rect fill="url(#fade)" height={6} width={Math.max(Math.abs(xm - xl), 1)} x={Math.min(xm, xl)} y={Y - 3} />
            {bars.map((b) => (
              <Rect fill={CROWD} fillOpacity={0.95} height={barH(b.usd)} key={b.x} rx={3} width={6} x={b.x - 3} y={Y - 8 - barH(b.usd)} />
            ))}
            {tops.map((b, n) => {
              const top = Y - 8 - barH(b.usd)
              const gap = n === 1 ? b.x - tops[0].x : 999
              if (Math.abs(gap) < 44) return null
              const anchor = Math.abs(gap) < 80 ? (gap > 0 ? 'start' : 'end') : 'middle'
              const lxx = anchor === 'middle' ? clampMid(b.x, 34) : b.x + (gap > 0 ? -8 : 8)
              return (
                <G key={`t${b.x}`}>
                  <SvgText fill={CROWD} fontSize={13} fontWeight="800" textAnchor={anchor} x={lxx} y={top - 19}>
                    {`${usd(b.usd)} liq`}
                  </SvgText>
                  <SvgText fill="#FFD2A1" fontSize={11} textAnchor={anchor} x={lxx} y={top - 6}>
                    {px(b.price)}
                  </SvgText>
                </G>
              )
            })}
            {end != null ? (
              <G>
                <Line stroke={C.text} strokeDasharray="5 4" strokeWidth={3} x1={xe} x2={xe} y1={8} y2={Y + 18} />
                <SvgText fill={C.text} fontSize={13} fontWeight="800" textAnchor={worstRight ? 'start' : 'end'} x={xe + (worstRight ? 8 : -8)} y={18}>
                  {worstText}
                </SvgText>
                {past ? (
                  <G>
                    <Rect fill={C.red} height={20} rx={10} width={chipW} x={worstRight ? xe + 8 + worstText.length * 7.4 + 6 : xe - 8 - worstText.length * 7.4 - 6 - chipW} y={4} />
                    <SvgText fill="#fff" fontSize={12} fontWeight="800" textAnchor="middle" x={(worstRight ? xe + 8 + worstText.length * 7.4 + 6 : xe - 8 - worstText.length * 7.4 - 6 - chipW) + chipW / 2} y={18}>
                      Past liq
                    </SvgText>
                  </G>
                ) : null}
              </G>
            ) : null}
            <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={xl} x2={xl} y1={Y - 16} y2={Y + 16} />
            <NowDot xl={xl} xm={xm} y={Y} />
            <SvgText fill={C.red} fontSize={15} fontWeight="800" textAnchor={liqLeft ? 'start' : 'end'} x={liqLeft ? Math.max(2, xl - 4) : Math.min(w - 2, xl + 4)} y={Y + 42}>
              {liqText}
            </SvgText>
            <SvgText fill={C.text} fontSize={15} fontWeight="800" textAnchor={liqLeft ? 'end' : 'start'} x={liqLeft ? Math.min(w - 2, xm + 6) : Math.max(2, xm - 6)} y={Y + 42}>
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
          <View style={{ backgroundColor: C.card, borderRadius: 20, gap: 12, padding: 20 }}>
            <Text style={{ color: C.text, fontSize: 18, fontWeight: '800' }}>How to read this</Text>
            <Text style={{ color: C.text, fontSize: 15, lineHeight: 21 }}>1. One price line. Left is lower, right is higher. The white dot is the price now, the red tick is where you get liquidated.</Text>
            <Text style={{ color: C.text, fontSize: 15, lineHeight: 21 }}>2. Orange bars are other traders who get liquidated at that price. Taller means more dollars.</Text>
            <Text style={{ color: C.text, fontSize: 15, lineHeight: 21 }}>3. The dashed line is the worst 24 hour move in the last 30 days. If it is past the red tick, a normal bad day reaches liquidation.</Text>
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
