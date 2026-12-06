import Ionicons from '@expo/vector-icons/Ionicons'
import { isAddress } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'

import { Banner, Btn, C, Card, Label, Pill, T } from '@/features/ui/kit'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { getPositions } from './api'
import { $selected, $watched, useSelected, useWatched } from './store'

const DEMO = [
  ['Trader A', 'XLNEqFBK5FwNmxqCNfy1iaJ5GDfNGzKz1NALTpgPnco'],
  ['Trader B', '8Mtzci2dVHHFe7kVkXFCt9NegD84scFwGLjUp1WRZzoH'],
] as const

export function TraderChips() {
  const watched = useWatched()
  const selected = useSelected()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {DEMO.map(([name, a]) => (
        <Pill
          active={selected === a}
          icon="person-circle-outline"
          key={a}
          onPress={() => {
            if (!watched.includes(a)) $watched.set([...watched, a])
            $selected.set(a)
          }}
        >
          {name}
        </Pill>
      ))}
    </View>
  )
}

/** Shown when the wallet being looked at has no Jupiter Perps positions: never a dead end. */
export function LiqEmptyState({ owner }: { owner: string | null }) {
  const q = useQuery({ enabled: !!owner, queryFn: () => getPositions(owner!), queryKey: ['positions', owner], refetchInterval: 60_000 })
  if (!owner || !q.data || q.data.positions.length) return null
  return (
    <Banner color={C.accent} icon="information-circle-outline">
      No Jupiter Perps positions for this wallet. Tap a live trader on Home, or watch any address.
    </Banner>
  )
}

export function LiqWatchCard() {
  const [text, setText] = useState('')
  const watched = useWatched()
  const selected = useSelected()
  const value = text.trim()
  const valid = isAddress(value)

  function add() {
    if (!watched.includes(value)) $watched.set([...watched, value])
    $selected.set(value)
    setText('')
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
      {watched.length ? <Label>Saved</Label> : null}
      {watched.map((a) => (
        <View key={a} style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <Pill active={selected === a} icon={selected === a ? 'eye' : 'eye-outline'} onPress={() => $selected.set(a)}>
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
      {selected ? (
        <Btn kind="secondary" onPress={() => $selected.set(null)}>
          Use connected wallet instead
        </Btn>
      ) : null}
    </Card>
  )
}
