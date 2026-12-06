import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Modal, Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Badge, Banner, Btn, C, Stat, T } from '@/features/ui/kit'
import { formatError } from '@/features/wallet/util/format-error'
import type { Position } from './api'
import { px, usd } from './risk'
import { decreasePosition } from './sign'
import { $selected } from './store'

export function LiqActionSheet({
  allowed,
  onClose,
  position: p,
}: {
  allowed: boolean
  onClose: () => void
  position: Position | null
}) {
  const { account, signAndSendTransaction } = useMobileWallet()
  const router = useRouter()
  const insets = useSafeAreaInsets()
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
    <Modal animationType="slide" navigationBarTranslucent onRequestClose={close} statusBarTranslucent transparent visible={!!p}>
      <View style={{ backgroundColor: 'rgba(0,0,0,0.65)', flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close sheet" onPress={close} style={{ flex: 1 }} />
        <View style={{ backgroundColor: C.card, borderColor: C.border, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, gap: 14, padding: 20, paddingBottom: insets.bottom + 20 }}>
          <View style={{ alignSelf: 'center', backgroundColor: C.border, borderRadius: 3, height: 5, width: 44 }} />
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
            <Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>{p ? `Close or reduce ${p.market}` : ''}</Text>
            {p ? <Badge color={C.accent}>{`${p.side.toUpperCase()} ${p.leverage.toFixed(1)}x`}</Badge> : null}
          </View>
          {p ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Stat compact label="Size" value={usd(p.sizeUsd)} />
              <Stat color={C.red} compact label="Liquidation" value={px(p.liqPrice)} />
              <Stat compact label="To liq" value={`${p.distancePct.toFixed(1)}%`} />
            </View>
          ) : null}
          <Text style={T.small}>Your wallet shows the exact transaction before you approve.</Text>
          {!allowed ? (
            <>
              <Banner color={C.amber} icon="eye-outline">
                View only. You are watching this address, so only its owner can close it.
              </Banner>
              <Btn
                onPress={() => {
                  close()
                  if (account) $selected.set(null)
                  else router.navigate('/')
                }}
              >
                {account ? 'Switch to my wallet' : 'Connect wallet to act'}
              </Btn>
            </>
          ) : (
            <>
              <Btn busy={busy} kind="danger" onPress={() => void run(1)}>
                Close 100%
              </Btn>
              <Btn disabled={busy} kind="secondary" onPress={() => void run(0.5)}>
                Reduce 50%
              </Btn>
            </>
          )}
          {res ? (
            <Banner color={res.ok ? C.green : C.red} icon={res.ok ? 'checkmark-circle' : 'alert-circle'}>
              {`${res.ok ? 'Done. ' : 'Failed. '}${res.text}`}
            </Banner>
          ) : null}
          <Btn kind="ghost" onPress={close}>
            Cancel
          </Btn>
        </View>
      </View>
    </Modal>
  )
}
