import Ionicons from '@expo/vector-icons/Ionicons'
import { isAddress } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Pressable, Text, TextInput, Vibration, View } from 'react-native'

import { Badge, Btn, C, Card, CountUp, HeroTint, Label, LiveDot, Pill, Skeleton, T } from '@/features/ui/kit'
import { MiniTrack } from '@/features/ui/price-track'
import { TokenIcon } from '@/features/ui/token-icon'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { getMarket } from './api'
import { usePositions } from './live'
import { pct, riskInfo, TIERS, usd } from './risk'
import { $selected, $watched, DEMO, useSelected, useWatched } from './store'
import { useOwner } from './use-owner'

export { DEMO }

const HERO_H = 200 // one height for every Home hero state, so nothing jumps

/** Live traders to try, described from their real positions. Tapping one opens Positions. */
export function TraderChips() {
  const router = useRouter()
  const selected = useSelected()
  return (
    <View style={{ gap: 10 }}>
      {DEMO.map(([name, a]) => (
        <TraderRow active={selected === a} address={a} key={a} name={name} onPress={() => {
          Vibration.vibrate(8)
          $selected.set(a)
          router.navigate('/positions')
        }} />
      ))}
    </View>
  )
}

function TraderRow({ active, address, name, onPress }: { active: boolean; address: string; name: string; onPress: () => void }) {
  const { loading, positions: ps } = usePositions(address)
  const total = ps.reduce((n, p) => n + p.sizeUsd, 0)
  const markets = [...new Set(ps.map((p) => p.market))]
  const sides = [...new Set(ps.map((p) => p.side))].join('/')
  const desc = loading ? 'Loading live positions...' : ps.length ? `${ps.map((p) => p.market).join('+')} ${sides}s, ${usd(total)}` : 'No open positions right now'
  const closest = ps.length ? Math.min(...ps.map((p) => p.distancePct)) : null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${desc}`}
      onPress={onPress}
      style={({ pressed }) => ({ alignItems: 'center', backgroundColor: active ? C.cardHi : C.card, borderColor: active ? C.accent : C.border, borderRadius: 18, borderWidth: 1.5, flexDirection: 'row', gap: 12, minHeight: 76, opacity: pressed ? 0.85 : 1, padding: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <View style={{ height: 48, width: 48 }}>
        {markets.length ? (
          <>
            <TokenIcon market={markets[0]} size={44} />
            {markets[1] ? (
              <View style={{ bottom: -2, position: 'absolute', right: -4 }}>
                <TokenIcon market={markets[1]} size={24} />
              </View>
            ) : null}
          </>
        ) : (
          <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 22, height: 44, justifyContent: 'center', width: 44 }}>
            <Ionicons color={C.muted} name="person-outline" size={20} />
          </View>
        )}
      </View>
      <View style={{ flex: 1, gap: 0 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8, height: 26 }}>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{name}</Text>
          {active ? (
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 4, marginLeft: 6 }}>
              <Ionicons color={C.accent} name="eye" size={14} />
              <Text style={{ color: C.accent, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 }}>WATCHING</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} style={{ color: C.muted, fontSize: 13 }}>{desc}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {closest != null ? <Text style={{ color: C.text, fontSize: 15, fontWeight: '800' }}>{pct(closest)}</Text> : null}
        {closest != null ? <Text style={{ color: C.muted, fontSize: 11 }}>from liq</Text> : <Ionicons color={C.muted} name="chevron-forward" size={20} />}
      </View>
    </Pressable>
  )
}

export function LiqWatchCard() {
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const router = useRouter()
  const watched = useWatched()
  const selected = useSelected()
  const { account } = useMobileWallet()
  const value = text.trim()
  const valid = isAddress(value)

  function add() {
    if (!watched.includes(value)) $watched.set([...watched, value])
    $selected.set(value)
    setText('')
    router.navigate('/positions')
  }

  return (
    <Card>
      <Text style={T.h2}>Watch any address</Text>
      <Text style={T.small}>Read-only. Paste a Solana address to see its Jupiter Perps risk.</Text>
      <Label>Solana address</Label>
      <View style={{ alignItems: 'center', backgroundColor: C.bg, borderColor: value && !valid ? C.red : focus ? C.accent : 'transparent', borderRadius: 14, borderWidth: 2, flexDirection: 'row', marginTop: -8, minHeight: 52, paddingLeft: 12 }}>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onBlur={() => setFocus(false)}
          onChangeText={setText}
          onFocus={() => setFocus(true)}
          placeholder="Paste or type an address"
          placeholderTextColor={C.muted}
          selectionColor={C.accent}
          style={{ color: C.text, flex: 1, fontSize: 15, paddingVertical: 12 }}
          value={text}
        />
        <Pressable
          accessibilityLabel="Paste from clipboard"
          accessibilityRole="button"
          onPress={async () => setText(await Clipboard.getStringAsync())}
          style={{ alignItems: 'center', height: 48, justifyContent: 'center', width: 48 }}
        >
          <Ionicons color={C.accent} name="clipboard-outline" size={22} />
        </Pressable>
      </View>
      {value && !valid ? <Text style={{ color: C.red, fontSize: 13 }}>Not a valid Solana address.</Text> : null}
      <Btn disabled={!valid} icon="eye-outline" onPress={add}>
        Watch
      </Btn>
      {value ? null : <Text style={[T.small, { marginTop: -8, textAlign: 'center' }]}>Paste an address above to switch Watch on.</Text>}
      {watched.length ? <Label>Saved addresses</Label> : null}
      {watched.map((a) => (
        <View key={a} style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <Pill active={selected === a} icon={selected === a ? 'eye' : 'eye-outline'} onPress={() => { $selected.set(a); router.navigate('/positions') }}>
              {ellipsify(a)}
            </Pill>
          </View>
          <Pressable
            accessibilityLabel={`Remove ${ellipsify(a)}`}
            accessibilityRole="button"
            onPress={() => {
              $watched.set(watched.filter((x) => x !== a))
              if (selected === a) $selected.set(null)
            }}
            style={{ alignItems: 'center', height: 44, justifyContent: 'center', width: 44 }}
          >
            <Ionicons color={C.muted} name="close" size={22} />
          </Pressable>
        </View>
      ))}
      {selected && account ? (
        <Btn kind="secondary" onPress={() => $selected.set(null)}>
          Use connected wallet instead
        </Btn>
      ) : null}
    </Card>
  )
}

/** Live proof on Home: the closest position of the address being watched (else the first demo trader), as a real mini card. */
export function LiveProof() {
  const router = useRouter()
  const { owner } = useOwner()
  const address = owner ?? DEMO[0][1]
  const { account } = useMobileWallet()
  const name = DEMO.find((d) => d[1] === address)?.[0] ?? (account?.address === address ? 'Your wallet' : ellipsify(address))
  const { loading, offline, positions, q, ready, serverDown } = usePositions(address)
  const p = positions[0] ?? null
  const m = useQuery({ enabled: !!p, queryFn: () => getMarket(p!.market), queryKey: ['market', p?.market], refetchInterval: 60_000 })
  if (!p)
    return loading && !offline ? (
      <View style={{ backgroundColor: C.card, borderRadius: 20, minHeight: HERO_H, padding: 16 }}><Skeleton h={22} w="40%" /><View style={{ height: 12 }} /><Skeleton h={52} w="50%" /><View style={{ height: 16 }} /><Skeleton h={36} /></View>
    ) : ready ? (
      <View style={{ alignItems: 'center', backgroundColor: C.card, borderRadius: 20, flexDirection: 'row', gap: 10, minHeight: HERO_H, padding: 16 }}>
        <Ionicons color={C.muted} name="analytics-outline" size={22} />
        <Text style={{ color: C.text, flex: 1, fontSize: 14, lineHeight: 20 }}>{`${name} has no open positions right now.`}</Text>
      </View>
    ) : (
      <View style={{ alignItems: 'center', backgroundColor: C.card, borderRadius: 20, flexDirection: 'row', gap: 10, minHeight: HERO_H, padding: 16 }}>
        <Ionicons color={C.amber} name="cloud-offline-outline" size={22} />
        <Text style={{ color: C.text, flex: 1, fontSize: 14, lineHeight: 20 }}>Offline. The live example needs a connection.</Text>
      </View>
    )
  const { color: live, level } = riskInfo(p, m.data)
  const off = offline || serverDown
  const color = off ? C.amber : live
  const ago = Math.max(1, Math.round((Date.now() - q.dataUpdatedAt) / 60000))
  return (
    <Pressable
      accessibilityLabel={`${off ? 'Offline, last data' : 'Live'}: ${name}, ${p.market} ${pct(p.distancePct)} to liquidation`}
      accessibilityRole="button"
      onPress={() => {
        $selected.set(address === account?.address ? null : address)
        router.navigate('/positions')
      }}
      style={({ pressed }) => ({ backgroundColor: C.card, borderRadius: 20, gap: 10, minHeight: HERO_H, overflow: 'hidden', padding: 16, transform: [{ scale: pressed ? 0.985 : 1 }] })}
    >
      <HeroTint color={color} />
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          {off ? <Ionicons color={C.amber} name="cloud-offline-outline" size={16} /> : <LiveDot color={color} />}
          <Text style={[T.label, off && { color: C.amber }]}>{off ? `Offline - last data ${ago} min ago` : `Live now - ${name}`}</Text>
        </View>
        {!off && level !== 'none' ? <Badge color={color} pulse={level === 'critical'}>{TIERS[level].label}</Badge> : null}
      </View>
      <Text style={{ color: C.text, fontSize: 17, fontWeight: '800' }}>{`${p.market} ${p.side} ${p.leverage.toFixed(1)}x`}</Text>
      <View style={{ alignItems: 'baseline', flexDirection: 'row', gap: 10 }}>
        <CountUp style={{ color, fontSize: 44, fontWeight: '800', letterSpacing: -1.2, lineHeight: 50 }} to={p.distancePct} />
        <Text style={T.label}>to liquidation</Text>
      </View>
      <MiniTrack p={p} />
    </Pressable>
  )
}
