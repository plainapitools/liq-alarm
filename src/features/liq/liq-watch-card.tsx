import { isAddress } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Text, View } from 'react-native'

import { ellipsify } from '@/features/wallet/util/ellipsify'
import { getPositions } from './api'
import { $selected, $watched, useSelected, useWatched } from './store'

const DEMO = [
  ['Trader A', 'XLNEqFBK5FwNmxqCNfy1iaJ5GDfNGzKz1NALTpgPnco'],
  ['Trader B', '8Mtzci2dVHHFe7kVkXFCt9NegD84scFwGLjUp1WRZzoH'],
] as const

export function TraderChips() {
  const watched = useWatched()
  return (
    <View className="flex-row gap-2">
      {DEMO.map(([name, a]) => (
        <Button
          className="flex-1"
          key={a}
          size="sm"
          variant="outline"
          onPress={() => {
            if (!watched.includes(a)) $watched.set([...watched, a])
            $selected.set(a)
          }}
        >
          {name}
        </Button>
      ))}
    </View>
  )
}

/** Shown when the wallet being looked at has no Jupiter Perps positions: never a dead end. */
export function LiqEmptyState({ owner }: { owner: string | null }) {
  const q = useQuery({ enabled: !!owner, queryFn: () => getPositions(owner!), queryKey: ['positions', owner], refetchInterval: 60_000 })
  if (!owner || !q.data || q.data.positions.length) return null
  return (
    <Card className="gap-3 p-5">
      <Text className="font-semibold text-neutral-900 dark:text-white">No Jupiter Perps positions for this wallet. Try a live trader:</Text>
      <TraderChips />
    </Card>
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
    <Card className="gap-3 p-5">
      <Card.Title className="text-xl font-bold">Watch any address (read-only)</Card.Title>
      <Input autoCapitalize="none" autoCorrect={false} onChangeText={setText} placeholder="Solana address" value={text} />
      <View className="flex-row gap-2">
        <Button className="flex-1" variant="outline" onPress={async () => setText(await Clipboard.getStringAsync())}>
          Paste
        </Button>
        <Button className="flex-1" isDisabled={!valid} onPress={add}>
          Watch
        </Button>
      </View>
      <Text className="text-muted">One tap: real Jupiter Perps traders</Text>
      <TraderChips />
      {value && !valid ? <Text className="text-red-500">Not a valid Solana address.</Text> : null}
      {watched.map((a) => (
        <View className="flex-row items-center gap-2" key={a}>
          <Button className="flex-1" size="sm" variant={selected === a ? 'primary' : 'outline'} onPress={() => $selected.set(a)}>
            {`${selected === a ? 'Watching ' : ''}${ellipsify(a)}`}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              $watched.set(watched.filter((x) => x !== a))
              if (selected === a) $selected.set(null)
            }}
          >
            Remove
          </Button>
        </View>
      ))}
      {selected ? (
        <Button variant="outline" onPress={() => $selected.set(null)}>
          Use connected wallet instead
        </Button>
      ) : null}
    </Card>
  )
}
