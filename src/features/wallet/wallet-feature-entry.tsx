import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text } from 'react-native'

import { LiqEmptyState, LiqWatchCard, TraderChips } from '@/features/liq/liq-watch-card'
import { useOwner } from '@/features/liq/use-owner'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const wallet = useMobileWallet()
  const { account, connect } = wallet
  const { owner } = useOwner()

  return (
    <ShellUiPage>
      <Text className="text-base text-neutral-900 dark:text-white">
        Liq Alarm warns your phone before Jupiter Perps liquidates your position.
      </Text>
      <Text className="text-neutral-600 dark:text-neutral-300">
        It shows how close you are, how often price has moved that far, and where other traders get liquidated.
      </Text>
      <Text className="font-semibold text-neutral-900 dark:text-white">Try a live trader (real Jupiter Perps positions):</Text>
      <TraderChips />
      <LiqEmptyState owner={owner} />
      {account ? (
        <WalletFeatureConnected account={account} wallet={wallet} />
      ) : (
        <WalletUiConnectButton connect={connect} size="lg">
          Connect Wallet
        </WalletUiConnectButton>
      )}
      <LiqWatchCard />
    </ShellUiPage>
  )
}
