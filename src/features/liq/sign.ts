import { transact } from '@solana-mobile/mobile-wallet-adapter-protocol-kit'
import { getBase58Decoder, getBase64Encoder, getTransactionDecoder } from '@solana/kit'

import { buildDecrease, type Position } from './api'

const identity = { name: 'Liq Alarm', uri: 'https://liqalarm.fun' }

/** Build the decrease tx on the backend, then sign+send it with the wallet on solana:mainnet
 *  (Jupiter Perps is mainnet only, whatever cluster the app UI is set to). */
export async function decreasePosition(p: Position, fraction: number): Promise<string> {
  const { tx } = await buildDecrease(p, fraction)
  const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(tx))
  const [sig] = await transact(async (wallet) => {
    await wallet.authorize({ chain: 'solana:mainnet', identity })
    return wallet.signAndSendTransactions({ transactions: [transaction] })
  })
  return getBase58Decoder().decode(sig)
}
