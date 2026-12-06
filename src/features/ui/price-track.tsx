import { useState } from 'react'
import { Text, View } from 'react-native'
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg'

import type { CrowdLevel, Position } from '@/features/liq/api'
import { px, usd } from '@/features/liq/risk'
import { C } from './kit'

const PAD = 22

/**
 * Horizontal price axis (low price left, high price right).
 * Mark price dot, liquidation line, crowd liquidation bubbles sized by $, and a bracket from the mark
 * showing the worst 24h move in the risky direction (real 30-day hourly candles). If the bracket passes
 * the liquidation line, a normal bad day reaches liquidation.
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
  const maxUsd = Math.max(1, ...levels.map((l) => l.usd))
  const gap = Math.abs(xm - xl)
  const stagger = gap < 130
  const H = stagger ? 168 : 134
  const Y = 74
  const crossed = end != null && (long ? end <= p.liqPrice : end >= p.liqPrice)
  const left = xl < xm
  const anchor = (isLeft: boolean) => (isLeft ? 'start' : 'end')
  const labelX = (v: number, isLeft: boolean) => Math.min(w - 4, Math.max(4, isLeft ? v - 2 : v + 2))
  const zoneX = left ? 6 : xl
  const zoneW = left ? Math.max(0, xl - 6) : Math.max(0, w - 6 - xl)
  const bx = Math.min(w - 70, Math.max(70, (xm + xe) / 2))

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg height={H} width={w}>
          {/* danger zone: beyond liquidation */}
          {zoneW > 6 ? (
            <G>
              <Rect fill={C.red} height={40} opacity={0.14} rx={8} width={zoneW} x={zoneX} y={Y - 20} />
              {zoneW > 78 ? (
                <SvgText fill={C.red} fontSize={9} fontWeight="800" letterSpacing={0.8} opacity={0.8} textAnchor="middle" x={zoneX + zoneW / 2 - 2} y={Y + 3}>
                  LIQUIDATED
                </SvgText>
              ) : null}
            </G>
          ) : null}
          <Rect fill="#273244" height={8} rx={4} width={w - 2 * PAD} x={PAD} y={Y - 4} />
          {/* distance between mark and liquidation, in the risk colour */}
          <Rect fill={color} height={8} opacity={0.8} rx={4} width={Math.max(gap, 2)} x={Math.min(xm, xl)} y={Y - 4} />
          {/* worst 24h bracket */}
          {end != null ? (
            <G>
              <Line stroke={color} strokeWidth={2.5} x1={xe} x2={xm} y1={34} y2={34} />
              <Line stroke={color} strokeWidth={2.5} x1={xe} x2={xe} y1={34} y2={44} />
              <Line stroke={color} strokeWidth={2.5} x1={xm} x2={xm} y1={34} y2={44} />
              <SvgText fill={color} fontSize={13} fontWeight="700" textAnchor="middle" x={bx} y={22}>
                {`Worst 24h ${long ? 'drop' : 'rise'} ${worst24!.toFixed(1)}%${crossed ? ' reaches liq' : ''}`}
              </SvgText>
            </G>
          ) : null}
          {/* crowd levels */}
          {levels.map((l) => (
            <Circle cx={x(l.price)} cy={Y} fill={C.amber} fillOpacity={0.92} key={l.price} r={5 + 9 * Math.sqrt(l.usd / maxUsd)} stroke={C.card} strokeWidth={2.5} />
          ))}
          {/* liquidation + mark */}
          <Line stroke={C.red} strokeLinecap="round" strokeWidth={4} x1={xl} x2={xl} y1={Y - 20} y2={Y + 20} />
          <Circle cx={xm} cy={Y} fill={C.text} r={8} stroke={C.card} strokeWidth={3} />
          <SvgText fill={C.muted} fontSize={11} fontWeight="700" letterSpacing={0.8} textAnchor={anchor(left)} x={labelX(xl, left)} y={110}>
            LIQUIDATION
          </SvgText>
          <SvgText fill={C.red} fontSize={16} fontWeight="800" textAnchor={anchor(left)} x={labelX(xl, left)} y={129}>
            {px(p.liqPrice)}
          </SvgText>
          <SvgText fill={C.muted} fontSize={11} fontWeight="700" letterSpacing={0.8} textAnchor={anchor(!left)} x={labelX(xm, !left)} y={stagger ? 148 : 110}>
            MARK
          </SvgText>
          <SvgText fill={C.text} fontSize={16} fontWeight="800" textAnchor={anchor(!left)} x={labelX(xm, !left)} y={stagger ? 166 : 129}>
            {px(p.markPrice)}
          </SvgText>
        </Svg>
      ) : (
        <View style={{ height: H }} />
      )}
      {levels.length ? (
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 2 }}>
          <View style={{ backgroundColor: C.amber, borderRadius: 6, height: 12, width: 12 }} />
          <Text style={{ color: C.muted, fontSize: 12 }}>{`Crowd liquidations, size = $ (biggest ${usd(Math.max(...levels.map((l) => l.usd)))})`}</Text>
        </View>
      ) : null}
    </View>
  )
}
