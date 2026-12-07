import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'

import { getCrowd, getPositions, type Position } from './api'
import { $alarmOwner, $settings, DEMO, isSnoozed, kv } from './store'
import { crowdBetween, pct, px, topCrowd, usd } from './risk'

const TASK = 'liq-alarm-check'
const REPEAT_MS = 6 * 3600_000 // don't repeat the same alert within 6h (background runs only)

export const CHANNEL = 'liq2'
export const SNOOZE_MS = 3600_000
/** Hold back background alerts for an hour (Snooze button on the notification). */
export const snooze = () => kv.set('snoozeUntil', Date.now() + SNOOZE_MS)
export const resumeAlerts = () => kv.set('snoozeUntil', 0)
Notifications.setNotificationCategoryAsync('liq', [
  { buttonTitle: 'Open', identifier: 'open', options: { opensAppToForeground: true } },
  { buttonTitle: 'Snooze 1h', identifier: 'snooze', options: { opensAppToForeground: false } },
]).catch(() => {})

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
})

export type CheckLogItem = { alerts: number; held?: number; closest: number | null; n: number; t: number; test: boolean }
export const readCheckLog = (): CheckLogItem[] => {
  try {
    return JSON.parse(kv.getString('checkLog') ?? '[]')
  } catch {
    return []
  }
}
function logCheck(positions: Position[], alerts: number, test: boolean, held = 0) {
  const closest = positions.length ? Math.min(...positions.map((p) => p.distancePct)) : null
  const item: CheckLogItem = { alerts, closest, held, n: positions.length, t: Date.now(), test }
  kv.set('checkLog', JSON.stringify([item, ...readCheckLog()].slice(0, 6)))
  kv.set('lastCheck', item.t)
}

function rich(p: Position | undefined, fullTitle: string, body: string, n: number) {
  const owner = $alarmOwner.get()
  const name = DEMO.find((d) => d[1] === owner)?.[0] ?? (owner ? `${owner.slice(0, 4)}...${owner.slice(-4)}` : 'Jupiter Perps')
  const test = fullTitle.startsWith('Test: ')
  const title = fullTitle.replace(/^Test: /, '')
  return {
    body: p ? `${body}
${p.side === 'long' ? 'Long' : 'Short'} ${p.leverage.toFixed(1)}x · ${usd(p.sizeUsd)}${n > 1 ? ` · ${n} positions watched` : ''}` : body,
    categoryIdentifier: 'liq',
    color: '#EF4444',
    data: { pubkey: p?.pubkey },
    interruptionLevel: 'timeSensitive' as const,
    priority: Notifications.AndroidNotificationPriority.MAX,
    sound: 'default' as const,
    subtitle: `${test ? 'Test alert' : 'Alert'} · ${name}`,
    title,
  }
}

/** Runs one check against the owner we last looked at. force=true skips the repeat guard (Test button). */
export async function runCheck(force = false): Promise<string[]> {
  const owner = $alarmOwner.get()
  if (!owner) return notify(force, 'Pick a wallet or a trader first, then I can watch real positions.')
  const { thresholdPct, crowdPct } = $settings.get()
  const { positions } = await getPositions(owner)
  const sent: string[] = []
  let held = 0
  for (const p of positions) {
    const alerts: [string, string][] = []
    if (p.distancePct < thresholdPct)
      alerts.push([`${p.market} ${p.side} ${pct(p.distancePct)} from liq`, `Now ${px(p.markPrice)} · liq ${px(p.liqPrice)}`])
    const crowd = await getCrowd(p.market).catch(() => null)
    // "Big" is relative: one of the 3 biggest clusters on this side for the market.
    const top = crowd ? topCrowd(p, crowd) : []
    const near = crowd && crowdBetween(p, crowd).find((l) => top.some((t) => t.price === l.price) && Math.abs(l.distancePct) <= crowdPct)
    if (near) alerts.push([`${p.market}: ${usd(near.usd)} liq at ${px(near.price)}`, `Crowd ahead of your ${px(p.liqPrice)} liq`])
    for (const [title, body] of alerts) {
      const key = `sent:${p.pubkey}:${title.slice(0, 24)}`
      if (!force && isSnoozed()) {
        held++ // snoozed: remembered, but not sent and not marked as sent, so it fires after the snooze ends
        continue
      }
      if (!force && Date.now() - (kv.getNumber(key) ?? 0) < REPEAT_MS) continue
      kv.set(key, Date.now())
      await Notifications.scheduleNotificationAsync({ content: rich(p, force ? `Test: ${title}` : title, body, positions.length), trigger: { channelId: CHANNEL } })
      sent.push(`${title}. ${body}`)
    }
  }
  if (!sent.length) {
    if (!force) return logCheck(positions, 0, false, held), [`${positions.length} position(s) checked, nothing to warn about.`]
    const n = positions.reduce((a, b) => (b.distancePct < a.distancePct ? b : a), positions[0])
    const title = n ? `Test: ${n.market} ${n.side} ${pct(n.distancePct)} from liq` : 'Test: notifications work'
    const body = n ? `Now ${px(n.markPrice)} · liq ${px(n.liqPrice)}` : 'No open positions to watch for this wallet.'
    await Notifications.scheduleNotificationAsync({ content: rich(n, title, body, positions.length), trigger: { channelId: CHANNEL } })
    sent.push(`${title}. ${body}`)
  }
  logCheck(positions, sent.length, force, held)
  return sent
}

async function notify(force: boolean, body: string) {
  if (!force) return [body]
  await Notifications.scheduleNotificationAsync({ content: rich(undefined, 'Test: notifications work', body, 0), trigger: { channelId: CHANNEL } })
  return [body]
}

TaskManager.defineTask(TASK, async () => {
  try {
    await runCheck()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

export const isAlarmOn = () => TaskManager.isTaskRegisteredAsync(TASK)

export async function alarmOff() {
  if (await isAlarmOn()) await BackgroundTask.unregisterTaskAsync(TASK)
}

export async function setupAlarm() {
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    bypassDnd: false,
    enableLights: true,
    importance: Notifications.AndroidImportance.MAX,
    lightColor: '#EF4444',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    name: 'Liquidation alarms',
    sound: 'default',
    vibrationPattern: [0, 250, 150, 250, 150, 500],
  })
  const { status } = await Notifications.requestPermissionsAsync()
  if (!(await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 })
  return status
}
