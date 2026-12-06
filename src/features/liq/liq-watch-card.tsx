import Ionicons from '@expo/vector-icons/Ionicons'
import { isAddress } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Pressable, Text, TextInput, View } from 'react-native'

import { Badge, Btn, C, Card, Label, Pill, T } from '@/features/ui/kit'
import { TokenIcon } from '@/features/ui/token-icon'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { getPositions } from './api'
import { usd } from './risk'
import { $selected, $watched, useSelected, useWatched } from './store'

export const DEMO = [
  ['Whale', 'XLNEqFBK5FwNmxqCNfy1iaJ5GDfNGzKz1NALTpgPnco'],
  ['Trader', '8Mtzci2dVHHFe7kVkXFCt9NegD84scFwGLjUp1WRZzoH'],
] as const

/** Live traders to try, described from their real positions. Tapping one opens Positions. */
export function TraderChips() {
  const router = useRouter()
  const selected = useSelected()
  return (
    <View style={{ gap: 10 }}>
      {DEMO.map(([name, a]) => (
        <TraderRow active={selected === a} address={a} key={a} name={name} onPress={() => {
          $selected.set(a)
          router.navigate('/positions')
        }} />
      ))}
    </View>
  )
}

function TraderRow({ active, address, name, onPress }: { active: boolean; address: string; name: string; onPress: () => void }) {
  const q = useQuery({ queryFn: () => getPositions(address), queryKey: ['positions', address], refetchInterval: 60_000 })
  const ps = q.data?.positions ?? []
  const total = ps.reduce((n, p) => n + p.sizeUsd, 0)
  const markets = [...new Set(ps.map((p) => p.market))]
  const sides = [...new Set(ps.map((p) => p.side))].join('/')
  const desc = q.isLoading ? 'Loading live positions...' : ps.length ? `${ps.map((p) => p.market).join('+')} ${sides}s, ${usd(total)}` : 'No open positions right now'
  const closest = ps.length ? Math.min(...ps.map((p) => p.distancePct)) : null
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}: ${desc}`}
      onPress={onPress}
      style={({ pressed }) => ({ alignItems: 'center', backgroundColor: C.card, borderColor: active ? C.accent : C.border, borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, minHeight: 64, opacity: pressed ? 0.85 : 1, padding: 12, transform: [{ scale: pressed ? 0.98 : 1 }] })}
    >
      <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'flex-start', width: 56 }}>
        {markets.length ? (
          markets.map((m, i) => (
            <View key={m} style={{ marginLeft: i ? -8 : 0 }}>
              <TokenIcon market={m} size={32} />
            </View>
          ))
        ) : (
          <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 16, height: 32, justifyContent: 'center', width: 32 }}>
            <Ionicons color={C.muted} name="person-outline" size={18} />
          </View>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{name}</Text>
          {active ? <Badge color={C.accent} icon="eye">WATCHING</Badge> : null}
        </View>
        <Text numberOfLines={1} style={{ color: C.muted, fontSize: 13 }}>{desc}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {closest != null ? <Text style={{ color: C.text, fontSize: 15, fontWeight: '800' }}>{`${closest.toFixed(0)}%`}</Text> : null}
        {closest != null ? <Text style={{ color: C.muted, fontSize: 11 }}>from liq</Text> : <Ionicons color={C.muted} name="chevron-forward" size={20} />}
      </View>
    </Pressable>
  )
}

export function LiqWatchCard() {
  const [text, setText] = useState('')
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
      <View style={{ alignItems: 'center', backgroundColor: C.bg, borderColor: value && !valid ? C.red : C.border, borderRadius: 14, borderWidth: 1, flexDirection: 'row', minHeight: 52, paddingLeft: 14 }}>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setText}
          placeholder="Solana address"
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
