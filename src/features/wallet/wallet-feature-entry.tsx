import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text, View } from 'react-native'

import { LiqEmptyState, LiqWatchCard, TraderChips } from '@/features/liq/liq-watch-card'
import { useOwner } from '@/features/liq/use-owner'
import { C, Card, Label, Screen } from '@/features/ui/kit'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const { owner } = useOwner()

  return (
    <Screen>
      <View style={{ gap: 8, paddingVertical: 8 }}>
        <Text style={{ color: C.text, fontSize: 34, fontWeight: '800', letterSpacing: -1, lineHeight: 40 }}>Know before you get liquidated.</Text>
        <Text style={{ color: C.muted, fontSize: 16, lineHeight: 22 }}>Your phone warns you before Jupiter Perps closes your position.</Text>
      </View>
      {account ? <WalletFeatureConnected account={account} wallet={wallet} /> : <WalletUiConnectButton connect={connect}>Connect wallet</WalletUiConnectButton>}
      <LiqEmptyState owner={owner} />
      <Card>
        <Label>Try a live trader</Label>
        <TraderChips />
        <Text style={{ color: C.muted, fontSize: 13 }}>Real Jupiter Perps positions, read-only.</Text>
      </Card>
      <LiqWatchCard />
    </Screen>
  )
}
