import { useQuery } from '@tanstack/react-query'
import { useLocalSearchParams } from 'expo-router'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useEffect, useState } from 'react'
import { Text, View } from 'react-native'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { getCrowd, getMarket, getPositions, type Position } from './api'
import { LiqActionSheet } from './liq-action-sheet'
import { LiqAttribution } from './liq-attribution'
import { LiqEmptyState } from './liq-watch-card'
import { badHourText, crowdBetween, fundingText, crowdSentence, px, riskInfo, snapshotAge, usd } from './risk'
import { useSettings } from './store'
import { useOwner } from './use-owner'

const refetchInterval = 60_000

export function LiqPositions() {
  const { isOwn, owner } = useOwner()
  const { devSign } = useSettings()
  const { open } = useLocalSearchParams<{ open?: string }>()
  const [sheet, setSheet] = useState<Position | null>(null)
  const q = useQuery({ enabled: !!owner, queryFn: () => getPositions(owner!), queryKey: ['positions', owner], refetchInterval })
  const positions = q.data?.positions ?? []

  useEffect(() => {
    const hit = positions.find((p) => p.pubkey === open)
    if (hit) setSheet(hit)
  }, [open, q.data]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ShellUiPage>
      <Text className="text-neutral-600 dark:text-neutral-300">
        {owner ? `${isOwn ? 'Your wallet' : 'Watching'} ${ellipsify(owner)}` : 'Connect a wallet or watch an address on the Wallet tab.'}
      </Text>
      {q.isLoading ? <Text className="text-muted">Loading...</Text> : null}
      {q.error ? <Text className="text-red-500">{String((q.error as Error).message)}</Text> : null}
      <LiqEmptyState owner={owner} />
      {positions.map((p) => (
        <PositionCard key={p.pubkey} p={p} onAct={() => setSheet(p)} />
      ))}
      <LiqAttribution />
      <LiqActionSheet allowed={isOwn || devSign} onClose={() => setSheet(null)} position={sheet} />
    </ShellUiPage>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View className="flex-row justify-between">
      <Text className="text-muted">{k}</Text>
      <Text className="font-medium text-neutral-900 dark:text-white">{v}</Text>
    </View>
  )
}

function PositionCard({ onAct, p }: { onAct: () => void; p: Position }) {
  const market = useQuery({ queryFn: () => getMarket(p.market), queryKey: ['market', p.market], refetchInterval })
  const crowd = useQuery({ queryFn: () => getCrowd(p.market), queryKey: ['crowd', p.market], refetchInterval })
  const { color, note } = riskInfo(p, market.data)
  const levels = crowd.data ? crowdBetween(p, crowd.data) : []
  const max = Math.max(1, ...levels.map((l) => l.usd))

  return (
    <Card className="gap-2 p-4">
      <View className="flex-row items-center justify-between">
        <Card.Title className="text-xl font-bold">{`${p.market} ${p.side.toUpperCase()} ${p.leverage.toFixed(1)}x`}</Card.Title>
        <Text style={{ color, fontSize: 20, fontWeight: '700' }}>{`${p.distancePct.toFixed(1)}% to liq`}</Text>
      </View>
      <Row k="Size" v={usd(p.sizeUsd)} />
      <Row k="Entry" v={px(p.entryPrice)} />
      <Row k="Mark" v={px(p.markPrice)} />
      <Row k="Liquidation" v={px(p.liqPrice)} />
      <Row k="PnL" v={`${p.pnlUsd >= 0 ? '+' : '-'}${usd(Math.abs(p.pnlUsd))}`} />
      <Text className="mt-1 text-neutral-700 dark:text-neutral-300" style={{ borderLeftColor: color, borderLeftWidth: 3, paddingLeft: 8 }}>
        {market.data ? badHourText(p, market.data) : market.error ? 'Odds unavailable.' : 'Loading odds...'}
      </Text>
      {note ? <Text className="font-medium" style={{ color }}>{note}</Text> : null}
      {market.data && fundingText(p, market.data) ? (
        <Text className="text-sm text-neutral-700 dark:text-neutral-300">{fundingText(p, market.data)}</Text>
      ) : null}
      <Text className="mt-2 font-semibold text-neutral-900 dark:text-white">Crowd liquidations before yours (snapshot)</Text>
      {crowd.data?.snapshotAt ? <Text className="text-sm text-muted">{snapshotAge(crowd.data.snapshotAt)}</Text> : null}
      {crowd.isLoading ? <Text className="text-muted">Loading...</Text> : null}
      {crowd.data && !levels.length ? <Text className="text-muted">No big clusters between mark and your liq price.</Text> : null}
      {levels.map((l) => (
        <View className="gap-1" key={l.price}>
          <View style={{ backgroundColor: '#F59E0B', borderRadius: 3, height: 8, width: `${Math.max(4, (l.usd / max) * 100)}%` }} />
          <Text className="text-sm text-neutral-700 dark:text-neutral-300">{crowdSentence(p, l)}</Text>
        </View>
      ))}
      <Button className="mt-2" onPress={onAct} variant="outline">
        Close or reduce...
      </Button>
    </Card>
  )
}
