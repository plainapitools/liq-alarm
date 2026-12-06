import Ionicons from '@expo/vector-icons/Ionicons'
import { Account } from '@wallet-ui/react-native-kit'
import { useToast } from 'heroui-native/toast'
import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'

import { Badge, C, Card } from '@/features/ui/kit'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_DISCONNECT_TOAST_ID = 'wallet-disconnect-error'

export function WalletFeatureAccount({ account, disconnect }: { account: Account; disconnect: () => Promise<void> }) {
  const label = account.label ?? 'Mobile wallet'
  const { toast } = useToast()
  const [isDisconnecting, setIsDisconnecting] = useState(false)
  const { data: skrDomain } = useGetPrimarySkrDomain(account.address)
  const { data: isSeekerVerified } = useHasSeekerGenesisToken(account.address)

  async function handleDisconnect() {
    if (isDisconnecting) return
    setIsDisconnecting(true)
    try {
      toast.hide(WALLET_DISCONNECT_TOAST_ID)
      await disconnect()
    } catch (error) {
      toast.show({
        description: formatError(error),
        id: WALLET_DISCONNECT_TOAST_ID,
        label: 'Could not disconnect wallet',
        placement: 'bottom',
        variant: 'danger',
      })
    } finally {
      setIsDisconnecting(false)
    }
  }

  return (
    <Card style={{ gap: 10 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
        <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 14, height: 44, justifyContent: 'center', width: 44 }}>
          <Ionicons color={C.accent} name="wallet" size={22} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: C.text, fontSize: 17, fontWeight: '700' }}>{label}</Text>
          <Text style={{ color: C.muted, fontSize: 14 }}>{skrDomain ? `${skrDomain} · ${ellipsify(account.address)}` : ellipsify(account.address)}</Text>
        </View>
        <Pressable
          accessibilityLabel="Disconnect wallet"
          accessibilityRole="button"
          disabled={isDisconnecting}
          onPress={() => void handleDisconnect()}
          style={{ alignItems: 'center', height: 44, justifyContent: 'center', paddingHorizontal: 6 }}
        >
          <Text style={{ color: C.muted, fontSize: 14, fontWeight: '600' }}>Disconnect</Text>
        </Pressable>
      </View>
      {isSeekerVerified ? <Badge color={C.green} icon="checkmark-circle">SEEKER GENESIS TOKEN HOLDER</Badge> : null}
    </Card>
  )
}
