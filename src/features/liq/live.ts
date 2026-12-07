import NetInfo from '@react-native-community/netinfo'
import { onlineManager, useQuery, useQueryClient } from '@tanstack/react-query'
import { useStore } from '@nanostores/react'
import { useRef } from 'react'
import { atom } from 'nanostores'

import { getPositions } from './api'

/** Phone connectivity, from the OS (reacts in about a second, no polling). */
export const $online = atom(true)
NetInfo.addEventListener((s) => {
  const on = s.isConnected !== false
  $online.set(on)
  onlineManager.setOnline(on) // react-query refetches stale data the moment we are back
})
export const useOnline = () => useStore($online)

export const POLL_MS = 60_000

/** The one positions query. Every screen uses this, so they all read the same snapshot and tick together. */
export function usePositions(owner: string | null) {
  const online = useOnline()
  const q = useQuery({ enabled: !!owner, queryFn: () => getPositions(owner!), queryKey: ['positions', owner], refetchInterval: POLL_MS })
  // Never show an old snapshot as if it were new: for an address first seen on this screen, wait for a refresh
  // (data under 5 s old counts as fresh). Offline or failing keeps showing the last saved data.
  const seen = useRef({ at: Date.now(), owner })
  if (seen.current.owner !== owner) seen.current = { at: Date.now(), owner }
  const serverDown = q.isError || q.failureCount > 0
  const awaiting = !!owner && !!q.data && online && !serverDown && q.dataUpdatedAt < seen.current.at && Date.now() - q.dataUpdatedAt > 5000
  const positions = awaiting ? [] : [...(q.data?.positions ?? [])].sort((a, b) => a.distancePct - b.distancePct)
  return { loading: q.isLoading || awaiting, offline: !online, positions, q, ready: !!q.data && !awaiting, serverDown, stale: !!q.data && (!online || serverDown) }
}

export function useRetry() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries()
}
