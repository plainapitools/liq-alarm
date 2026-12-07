import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { Text, View } from 'react-native'

import { LiqWatchCard, LiveProof, TraderChips } from '@/features/liq/liq-watch-card'
import { $selected } from '@/features/liq/store'
import { C, Label, Screen } from '@/features/ui/kit'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const router = useRouter()
  const { account, connect } = wallet

  return (
    <Screen keyboardEnd>
      <View style={{ gap: 12, paddingVertical: 4 }}>
        <Text style={{ color: C.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.8, lineHeight: 36 }}>Don't get liquidated{'\n'}in your sleep.</Text>
        <Text style={{ color: C.muted, fontSize: 15, lineHeight: 21 }}>Liq Alarm watches your Jupiter Perps positions and alerts you before liquidation.</Text>
      </View>
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <WalletUiConnectButton
          connect={async () => {
            await connect()
            $selected.set(null)
            router.navigate('/positions')
          }}
        >
          Connect wallet
        </WalletUiConnectButton>
      )}
      <LiveProof />
      <View style={{ gap: 10 }}>
        <Label>Try a live trader</Label>
        <TraderChips />
      </View>
      <LiqWatchCard />
    </Screen>
  )
}
