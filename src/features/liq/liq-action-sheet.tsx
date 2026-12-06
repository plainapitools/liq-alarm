import { Alert } from 'heroui-native'
import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Modal, Text, View } from 'react-native'

import { formatError } from '@/features/wallet/util/format-error'
import type { Position } from './api'
import { px, usd } from './risk'
import { decreasePosition } from './sign'

export function LiqActionSheet({
  allowed,
  onClose,
  position: p,
}: {
  allowed: boolean
  onClose: () => void
  position: Position | null
}) {
  const { signAndSendTransaction } = useMobileWallet()
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<{ ok: boolean; text: string } | null>(null)

  async function run(fraction: number) {
    if (!p) return
    setBusy(true)
    setRes(null)
    try {
      setRes({ ok: true, text: `Sent. Signature: ${await decreasePosition(p, fraction, signAndSendTransaction)}` })
    } catch (e) {
      setRes({ ok: false, text: formatError(e) })
    } finally {
      setBusy(false)
    }
  }
  const close = () => {
    setRes(null)
    onClose()
  }

  return (
    <Modal animationType="slide" onRequestClose={close} transparent visible={!!p}>
      <View className="flex-1 justify-end bg-black/60">
        <Card className="gap-3 rounded-b-none p-5">
          <Card.Title className="text-xl font-bold">{p ? `${p.market} ${p.side} ${p.leverage.toFixed(1)}x` : ''}</Card.Title>
          <Card.Description>
            {p ? `Size ${usd(p.sizeUsd)}, liq ${px(p.liqPrice)}, ${p.distancePct.toFixed(1)}% away. Your wallet shows the exact transaction before you approve.` : ''}
          </Card.Description>
          {!allowed ? (
            <Text className="text-amber-500">
              Disabled: you are only watching this address. Connect the wallet that owns the position to act on it.
            </Text>
          ) : null}
          <Button isDisabled={!allowed || busy} onPress={() => void run(1)} variant="danger">
            {busy ? 'Working...' : 'Close 100%'}
          </Button>
          <Button isDisabled={!allowed || busy} onPress={() => void run(0.5)} variant="outline">
            Reduce 50%
          </Button>
          {res ? (
            <Alert status={res.ok ? 'success' : 'danger'}>
              <Alert.Indicator />
              <Alert.Content>
                <Alert.Title>{res.ok ? 'Done' : 'Failed'}</Alert.Title>
                <Alert.Description>{res.text}</Alert.Description>
              </Alert.Content>
            </Alert>
          ) : null}
          <Button onPress={close} variant="ghost">
            Cancel
          </Button>
        </Card>
      </View>
    </Modal>
  )
}
