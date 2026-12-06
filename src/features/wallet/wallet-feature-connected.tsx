import type { Account, useMobileWallet } from '@wallet-ui/react-native-kit'

import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'

export function WalletFeatureConnected({
  account,
  wallet,
}: {
  account: Account
  wallet: ReturnType<typeof useMobileWallet>
}) {
  return <WalletFeatureAccount account={account} disconnect={wallet.disconnect} />
}
