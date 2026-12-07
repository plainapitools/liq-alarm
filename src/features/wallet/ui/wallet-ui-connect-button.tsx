import { useToast } from 'heroui-native/toast'
import { useState, type PropsWithChildren } from 'react'

import { Btn } from '@/features/ui/kit'
import { formatError } from '@/features/wallet/util/format-error'

const WALLET_CONNECT_TOAST_ID = 'wallet-connect-error'

function getErrorCode(error: unknown) {
  if (error !== null && typeof error === 'object' && 'code' in error) {
    return String(error.code)
  }

  return ''
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  if (error !== null && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }

  return typeof error === 'string' ? error : ''
}

export function isWalletConnectionCanceled(error: unknown) {
  const code = getErrorCode(error)
  const message = getErrorMessage(error)

  return (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'Session not established: Local association cancelled by user' ||
    message.includes('CancellationException') ||
    message.includes('Local association cancelled by user') ||
    /authorization request failed/i.test(message) // what a wallet's Decline button returns
  )
}

export function WalletUiConnectButton({
  children = 'Connect Wallet',
  connect,
}: PropsWithChildren<{ connect: () => Promise<unknown> }>) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function handleConnect() {
    try {
      toast.hide(WALLET_CONNECT_TOAST_ID)
      setBusy(true)
      await connect()
    } catch (error) {
      const isCanceled = isWalletConnectionCanceled(error)

      toast.show({
        actionLabel: 'Try again',
        description: isCanceled
          ? 'The wallet connection request was dismissed before authorization completed.'
          : formatError(error),
        duration: 'persistent',
        id: WALLET_CONNECT_TOAST_ID,
        label: isCanceled ? 'Wallet connection canceled' : 'Could not connect wallet',
        onActionPress: ({ hide }) => {
          hide(WALLET_CONNECT_TOAST_ID)
          void handleConnect()
        },
        placement: 'bottom',
        variant: isCanceled ? 'warning' : 'danger',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Btn busy={busy} icon="wallet-outline" onPress={() => void handleConnect()}>
      {children}
    </Btn>
  )
}
