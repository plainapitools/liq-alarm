import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useEffect } from 'react'

import { $alarmOwner, useSelected } from './store'

/** Address being looked at: the picked watch address, else the connected wallet. */
export function useOwner() {
  const { account } = useMobileWallet()
  const selected = useSelected()
  const owner: string | null = selected ?? account?.address ?? null
  useEffect(() => {
    if (owner) $alarmOwner.set(owner)
  }, [owner])
  return { account, isOwn: !!owner && owner === account?.address, owner }
}
