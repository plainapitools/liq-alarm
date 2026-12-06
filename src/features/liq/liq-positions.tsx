import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, Text, Vibration, View } from 'react-native'

import { ellipsify } from '@/features/wallet/util/ellipsify'
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { Chevron, HeroTint, Badge, Btn, C, Card, Collapsible, CountUp, EmptyState, PositionSkeleton, RISK, Row, Screen, Stat, SummarySkeleton, T, UpdatedAgo, NUM } from '@/features/ui/kit'
import { CROWD, MiniTrack, PriceTrack } from '@/features/ui/price-track'
import { getCrowd, getMarket, getPositions, type Position } from './api'
import { LiqActionSheet } from './liq-action-sheet'
import { TraderSheet } from './trader-sheet'
import { LiqAttribution } from './liq-attribution'
import { DEMO } from './liq-watch-card'
import { badHourText, crowdBetween, px, riskInfo, snapshotAge, usd } from './risk'
import { $selected, useSettings } from './store'
import { useOwner } from './use-owner'

const refetchInterval = 60_000

export function LiqPositions() {
  const { isOwn, owner } = useOwner()
  const { devSign } = useSettings()
  const { open } = useLocalSearchParams<{ open?: string }>()
  const [sheet, setSheet] = useState<Position | null>(null)
  const qc = useQueryClient()
  const q = useQuery({ enabled: !!owner, queryFn: () => getPositions(owner!), queryKey: ['positions', owner], refetchInterval })
  const positions = [...(q.data?.positions ?? [])].sort((a, b) => a.distancePct - b.distancePct)
  const [pick, setPick] = useState(false)

  useEffect(() => {
    const hit = positions.find((p) => p.pubkey === open)
    if (hit) setSheet(hit)
  }, [open, q.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const router = useRouter()
  const failing = q.isError || q.failureCount > 0
  const stale = !!q.data && failing
  const src = owner ? (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: -4, minHeight: 44 }}>
      <Pressable
        accessibilityHint="Choose another address"
        accessibilityRole="button"
        onPress={() => setPick(true)}
        style={({ pressed }) => ({ alignItems: 'center', backgroundColor: C.card, borderRadius: 22, flexDirection: 'row', gap: 8, minHeight: 44, opacity: pressed ? 0.85 : 1, paddingHorizontal: 12 })}
      >
        <Ionicons color={C.accent} name={isOwn ? 'wallet-outline' : 'eye-outline'} size={16} />
        <Text style={{ color: C.text, fontSize: 14, fontWeight: '600' }}>{isOwn ? `Your wallet ${ellipsify(owner)}` : (DEMO.find((d) => d[1] === owner)?.[0] ?? ellipsify(owner))}</Text>
        <Ionicons color={C.muted} name="chevron-down" size={16} />
      </Pressable>
      {q.dataUpdatedAt ? <UpdatedAgo at={q.dataUpdatedAt} busy={q.isFetching} stale={stale} /> : null}
    </View>
  ) : null
  const total = positions.reduce((n, p) => n + p.sizeUsd, 0)
  const closest = positions.length ? Math.min(...positions.map((p) => p.distancePct)) : null

  return (
    <Screen footer={<LiqAttribution />} onRefresh={() => qc.invalidateQueries()} resetKey={owner} sub={src} title="Positions">
      {!owner ? (
        <EmptyState icon="wallet-outline" text="Connect your wallet, or pick a live trader to see how close they are to liquidation." title="Nothing to watch yet">
          <Btn onPress={() => router.navigate('/')}>Go to Home</Btn>
        </EmptyState>
      ) : null}
      {q.isLoading && !failing ? (
        <>
          <SummarySkeleton />
          <PositionSkeleton />
          <PositionSkeleton />
        </>
      ) : null}
      {owner && failing ? (
        <View style={{ alignItems: 'center', backgroundColor: C.amber + '1F', borderRadius: 16, flexDirection: 'row', gap: 10, height: 68, paddingLeft: 14, paddingRight: 12 }}>
          <Ionicons color={C.amber} name="cloud-offline-outline" size={22} />
          <Text style={{ color: C.text, flex: 1, fontSize: 14, lineHeight: 19 }}>{q.data ? "Can't reach server. Showing last data." : "Can't reach server. Check your connection."}</Text>
          <Btn busy={q.isFetching} compact kind="secondary" onPress={() => void q.refetch()} style={{ minHeight: 44, paddingHorizontal: 16 }}>
            Retry
          </Btn>
        </View>
      ) : positions.length ? (
        <View style={{ flexDirection: 'row', gap: 8, height: 68 }}>
          <Stat compact label="Total size" value={usd(total)} />
          <Stat color={closest != null && closest < 25 ? C.red : C.text} compact count={closest ?? undefined} label="Closest" value={closest != null ? `${closest.toFixed(1)}%` : ''} />
          <Stat compact label="Positions" value={String(positions.length)} />
        </View>
      ) : null}
      {owner && q.data && !positions.length ? (
        <EmptyState icon="analytics-outline" text="This address has no Jupiter Perps positions right now. Try a live trader to see how Liq Alarm works." title="No open positions">
          <Btn onPress={() => $selected.set(DEMO[0][1])}>{`Try ${DEMO[0][0]}`}</Btn>
          <Btn kind="secondary" onPress={() => router.navigate('/')}>
            Watch another address
          </Btn>
        </EmptyState>
      ) : null}
      {positions.map((p, n) => (
        <PositionCard canAct={isOwn || devSign} defaultOpen={n === 0} lead={n === 0 && positions.length > 1} key={`${owner}:${p.pubkey}`} p={p} onAct={() => setSheet(p)} />
      ))}
      <TraderSheet onClose={() => setPick(false)} visible={pick} />
      <LiqActionSheet allowed={isOwn || devSign} onClose={() => setSheet(null)} position={sheet} />
    </Screen>
  )
}

function PositionCard({ canAct, defaultOpen, lead, onAct, p }: { canAct: boolean; defaultOpen: boolean; lead?: boolean; onAct: () => void; p: Position }) {
  const [open, setOpen] = useState(defaultOpen)
  const [closing, setClosing] = useState(false)
  const fade = useSharedValue(1)
  const fadeSt = useAnimatedStyle(() => ({ opacity: fade.value }))
  // Collapse in two steps: the body fades out first (140 ms), then the card shrinks, so no text smears across the track.
  const toggle = () => {
    Vibration.vibrate(8)
    if (open) {
      setClosing(true)
      fade.value = withTiming(0, { duration: 140 })
      setTimeout(() => {
        setOpen(false)
        setClosing(false)
      }, 150)
    } else {
      fade.value = 1
      setOpen(true)
    }
  }
  const market = useQuery({ queryFn: () => getMarket(p.market), queryKey: ['market', p.market], refetchInterval })
  const crowd = useQuery({ queryFn: () => getCrowd(p.market), queryKey: ['crowd', p.market], refetchInterval })
  const { color, h24, level, short } = riskInfo(p, market.data)
  const levels = crowd.data ? crowdBetween(p, crowd.data) : []
  const pnl = `${p.pnlUsd >= 0 ? '+' : '-'}${usd(Math.abs(p.pnlUsd))}`
  const f = market.data?.perpsCrowd

  return (
    <Animated.View layout={LinearTransition.duration(220)}>
      <Card style={{ gap: 12, overflow: 'hidden', padding: 16 }}>
        {lead ? <HeroTint color={color} /> : null}
        <Pressable
          accessibilityHint={open ? 'Collapse position' : 'Show full position'}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          disabled={closing}
          onPress={toggle}
          style={({ pressed }) => ({ gap: 10, transform: [{ scale: pressed ? 0.985 : 1 }] })}
        >
          <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
              <Text style={{ color: C.text, fontSize: 20, fontWeight: '800' }}>{p.market}</Text>
              <Badge color={C.accent}>{`${p.side.toUpperCase()} ${p.leverage.toFixed(1)}x`}</Badge>
            </View>
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
              {level !== 'none' ? <Badge color={color}>{RISK[level].label}</Badge> : null}
              <Chevron open={open && !closing} />
            </View>
          </View>
          <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 10 }}>
            <View accessible accessibilityLabel={`${p.distancePct.toFixed(1)} percent to liquidation`}>
              <CountUp style={{ color, fontSize: open || lead ? 52 : 40, fontWeight: '800', letterSpacing: -1.5, lineHeight: open || lead ? 58 : 46 }} to={p.distancePct} />
            </View>
            <Text style={T.label}>to liquidation</Text>
          </View>
          {open ? null : <MiniTrack p={p} />}
        </Pressable>

        {open ? (
          <Animated.View entering={FadeIn.duration(260)} style={[{ gap: 12 }, fadeSt]}>
            <Text style={{ color: C.text, fontSize: 14, lineHeight: 20 }}>{short || (market.error ? 'Risk data unavailable.' : 'Loading 30-day moves...')}</Text>
            <PriceTrack color={color} levels={levels} p={p} worst24={h24} />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Stat compact label="Size" value={usd(p.sizeUsd)} />
              <Stat compact label="Entry" value={px(p.entryPrice)} />
              <Stat color={p.pnlUsd >= 0 ? C.green : C.red} compact label="PnL" value={pnl} />
            </View>

            <Collapsible title="Details">
              {market.data ? <Text style={T.small}>{badHourText(p, market.data)}</Text> : null}
              <View style={{ gap: 2 }}>
                {f ? <Row k="Funding rate" v={`${f.fundingPct >= 0 ? '+' : ''}${f.fundingPct.toFixed(4)}%`} /> : null}
                {f ? <Row k="Open interest" v={usd(f.openInterestUsd)} /> : null}
              </View>
              <View style={{ gap: 8 }}>
                <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>Crowd liquidations before yours</Text>
                {crowd.data?.snapshotAt ? <Text style={T.small}>{snapshotAge(crowd.data.snapshotAt)}</Text> : null}
                {crowd.isLoading ? <Text style={T.small}>Loading...</Text> : null}
                {crowd.data && !levels.length ? <Text style={T.small}>No big clusters between mark and your liq price.</Text> : null}
                {levels.map((l) => (
                  <View key={l.price} style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
                    <View style={{ backgroundColor: CROWD, borderRadius: 2, height: 14, width: 5 }} />
                    <Text style={{ color: C.text, flex: 1, fontSize: 14 }}>{`${usd(l.usd)} of ${l.side}s liquidate at ${px(l.price)}`}</Text>
                  </View>
                ))}
              </View>
            </Collapsible>

            {canAct ? (
              <Btn compact kind={level === 'high' ? 'dangerOutline' : 'secondary'} onPress={onAct}>
                Close or reduce
              </Btn>
            ) : (
              <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8, height: 32, justifyContent: 'center', marginTop: -8 }}>
                <Ionicons color={C.muted} name="lock-closed-outline" size={16} />
                <Text style={T.small}>View only. Connect this wallet to close or reduce.</Text>
              </View>
            )}
          </Animated.View>
        ) : null}
      </Card>
    </Animated.View>
  )
}
