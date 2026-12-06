import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'

import { ellipsify } from '@/features/wallet/util/ellipsify'
import { Badge, Btn, C, Card, Collapsible, PositionSkeleton, RISK, Row, Screen, Stat, T } from '@/features/ui/kit'
import { PriceTrack } from '@/features/ui/price-track'
import { getCrowd, getMarket, getPositions, type Position } from './api'
import { LiqActionSheet } from './liq-action-sheet'
import { LiqAttribution } from './liq-attribution'
import { LiqEmptyState } from './liq-watch-card'
import { badHourText, crowdBetween, px, riskInfo, snapshotAge, usd } from './risk'
import { useSettings } from './store'
import { useOwner } from './use-owner'

const refetchInterval = 60_000

export function LiqPositions() {
  const { isOwn, owner } = useOwner()
  const { devSign } = useSettings()
  const { open } = useLocalSearchParams<{ open?: string }>()
  const [sheet, setSheet] = useState<Position | null>(null)
  const qc = useQueryClient()
  const q = useQuery({ enabled: !!owner, queryFn: () => getPositions(owner!), queryKey: ['positions', owner], refetchInterval })
  const positions = q.data?.positions ?? []

  useEffect(() => {
    const hit = positions.find((p) => p.pubkey === open)
    if (hit) setSheet(hit)
  }, [open, q.data]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen onRefresh={() => qc.invalidateQueries()} title="Positions">
      {owner ? (
        <View style={{ alignItems: 'center', alignSelf: 'flex-start', backgroundColor: C.card, borderColor: C.border, borderRadius: 20, borderWidth: 1, flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Ionicons color={C.accent} name={isOwn ? 'wallet-outline' : 'eye-outline'} size={16} />
          <Text style={{ color: C.text, fontSize: 14, fontWeight: '600' }}>{`${isOwn ? 'Your wallet' : 'Watching'} ${ellipsify(owner)}`}</Text>
        </View>
      ) : (
        <Text style={T.body}>Connect a wallet or watch an address on Home.</Text>
      )}
      {q.isLoading ? <PositionSkeleton /> : null}
      {q.error ? <Text style={{ color: C.red }}>{String((q.error as Error).message)}</Text> : null}
      <LiqEmptyState owner={owner} />
      {positions.map((p) => (
        <PositionCard key={p.pubkey} p={p} onAct={() => setSheet(p)} />
      ))}
      <LiqAttribution />
      <LiqActionSheet allowed={isOwn || devSign} onClose={() => setSheet(null)} position={sheet} />
    </Screen>
  )
}

function PositionCard({ onAct, p }: { onAct: () => void; p: Position }) {
  const market = useQuery({ queryFn: () => getMarket(p.market), queryKey: ['market', p.market], refetchInterval })
  const crowd = useQuery({ queryFn: () => getCrowd(p.market), queryKey: ['crowd', p.market], refetchInterval })
  const { color, h24, level, short } = riskInfo(p, market.data)
  const levels = crowd.data ? crowdBetween(p, crowd.data) : []
  const pnl = `${p.pnlUsd >= 0 ? '+' : '-'}${usd(Math.abs(p.pnlUsd))}`
  const f = market.data?.perpsCrowd

  return (
    <Card style={{ gap: 16, padding: 20 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
          <Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>{p.market}</Text>
          <Badge color={C.accent}>{`${p.side.toUpperCase()} ${p.leverage.toFixed(1)}x`}</Badge>
        </View>
        {level !== 'none' ? <Badge color={color}>{RISK[level].label}</Badge> : null}
      </View>

      <View>
        <Text accessibilityLabel={`${p.distancePct.toFixed(1)} percent to liquidation`} style={{ color, fontSize: 60, fontWeight: '800', letterSpacing: -2, lineHeight: 66 }}>
          {`${p.distancePct.toFixed(1)}%`}
        </Text>
        <Text style={T.label}>to liquidation</Text>
      </View>
      {short ? <Text style={{ color: C.text, fontSize: 15, fontWeight: '600', lineHeight: 21 }}>{short}</Text> : <Text style={T.small}>{market.error ? 'Risk data unavailable.' : 'Loading 30-day moves...'}</Text>}

      <PriceTrack color={color} levels={levels} p={p} worst24={h24} />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <Stat label="Size" value={usd(p.sizeUsd)} />
        <Stat label="Leverage" value={`${p.leverage.toFixed(1)}x`} />
        <Stat label="Entry" value={px(p.entryPrice)} />
        <Stat label="Mark" value={px(p.markPrice)} />
        <Stat color={C.red} label="Liquidation" value={px(p.liqPrice)} />
        <Stat color={p.pnlUsd >= 0 ? C.green : C.red} label="PnL" value={pnl} />
      </View>

      <Collapsible title="Details">
        {market.data ? <Text style={T.small}>{badHourText(p, market.data)}</Text> : null}
        {f ? (
          <View style={{ gap: 6 }}>
            <Row k="Funding / period (top CEX perps)" v={`${f.fundingPct >= 0 ? '+' : ''}${f.fundingPct.toFixed(4)}%`} />
            <Row k="Open interest" v={usd(f.openInterestUsd)} />
          </View>
        ) : null}
        <View style={{ gap: 8 }}>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>Crowd liquidations before yours</Text>
          {crowd.data?.snapshotAt ? <Text style={T.small}>{snapshotAge(crowd.data.snapshotAt)}</Text> : null}
          {crowd.isLoading ? <Text style={T.small}>Loading...</Text> : null}
          {crowd.data && !levels.length ? <Text style={T.small}>No big clusters between mark and your liq price.</Text> : null}
          {levels.map((l) => (
            <View key={l.price} style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
              <View style={{ backgroundColor: C.amber, borderRadius: 6, height: 12, width: 12 }} />
              <Text style={{ color: C.text, flex: 1, fontSize: 14 }}>{`${usd(l.usd)} of ${l.side}s liquidate at ${px(l.price)}`}</Text>
            </View>
          ))}
        </View>
      </Collapsible>

      <Btn kind="secondary" onPress={onAct}>
        Close or reduce
      </Btn>
    </Card>
  )
}
