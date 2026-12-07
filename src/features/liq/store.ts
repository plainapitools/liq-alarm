import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

export const kv = createMMKV({ id: 'liq' })

export type Settings = { thresholdPct: number; crowdPct: number; devSign: boolean }
const load = <T,>(key: string, fallback: T): T => {
  try {
    const s = kv.getString(key)
    return s ? (JSON.parse(s) as T) : fallback
  } catch {
    return fallback
  }
}
function persisted<T>(key: string, fallback: T) {
  const $a = atom<T>(load(key, fallback))
  $a.listen((v) => kv.set(key, JSON.stringify(v)))
  return $a
}

export const $watched = persisted<string[]>('watched', [])
// null = use the connected wallet
export const $selected = persisted<string | null>('selected', null)
export const $settings = persisted<Settings>('settings', { thresholdPct: 10, crowdPct: 3, devSign: false })
// Owner the background task checks (written by useOwner).
export const $alarmOwner = persisted<string | null>('alarmOwner', null)

export type Armed = { address: string; at: number; signature: string }
export const $armed = persisted<Armed | null>('armed', null)
export const useArmed = () => useStore($armed)
export const useWatched = () => useStore($watched)
export const useSelected = () => useStore($selected)
export const useSettings = () => useStore($settings)

export const DEMO = [
  ['Whale', 'XLNEqFBK5FwNmxqCNfy1iaJ5GDfNGzKz1NALTpgPnco'],
  ['Trader', '8Mtzci2dVHHFe7kVkXFCt9NegD84scFwGLjUp1WRZzoH'],
] as const

/** Hold back background alerts: persisted until-time, checked before every alert. */
export const snoozeUntil = () => kv.getNumber('snoozeUntil') ?? 0
export const isSnoozed = (now = Date.now()) => now < snoozeUntil()
