import { getBase58Decoder, getBase64Encoder, getTransactionDecoder, type Transaction } from '@solana/kit'

import { buildDecrease, type Position } from './api'

/** Build the decrease tx on the backend, then sign+send it with the connected wallet session
 *  (same app identity and auth token as connect, so no second authorize screen). The app runs on mainnet only. */
export async function decreasePosition(
  p: Position,
  fraction: number,
  signAndSend: (tx: Transaction, minContextSlot: bigint) => Promise<unknown>,
): Promise<string> {
  const { tx } = await buildDecrease(p, fraction)
  const transaction = getTransactionDecoder().decode(getBase64Encoder().encode(tx))
  return getBase58Decoder().decode((await signAndSend(transaction, 0n)) as Uint8Array)
}
