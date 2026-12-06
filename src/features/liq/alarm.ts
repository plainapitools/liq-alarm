import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'

import { getCrowd, getPositions } from './api'
import { $alarmOwner, $settings, kv } from './store'
import { crowdBetween, px, topCrowd, usd } from './risk'

const TASK = 'liq-alarm-check'
const REPEAT_MS = 6 * 3600_000 // don't repeat the same alert within 6h (background runs only)

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
})

/** Runs one check against the owner we last looked at. force=true skips the repeat guard (Test button). */
export async function runCheck(force = false): Promise<string[]> {
  const owner = $alarmOwner.get()
  if (!owner) return notify(force, 'Pick a wallet or a trader first, then I can watch real positions.')
  const { thresholdPct, crowdPct } = $settings.get()
  const { positions } = await getPositions(owner)
  const sent: string[] = []
  for (const p of positions) {
    const alerts: [string, string][] = []
    if (p.distancePct < thresholdPct)
      alerts.push([`${p.market} ${p.side} ${p.distancePct.toFixed(0)}% from liquidation`, `Liq ${px(p.liqPrice)}, now ${px(p.markPrice)}`])
    const crowd = await getCrowd(p.market).catch(() => null)
    // "Big" is relative: one of the 3 biggest clusters on this side for the market.
    const top = crowd ? topCrowd(p, crowd) : []
    const near = crowd && crowdBetween(p, crowd).find((l) => top.some((t) => t.price === l.price) && Math.abs(l.distancePct) <= crowdPct)
    if (near) alerts.push([`${p.market}: ${usd(near.usd)} liquidates at ${px(near.price)}`, `Crowd ahead of your ${px(p.liqPrice)} liquidation`])
    for (const [title, body] of alerts) {
      const key = `sent:${p.pubkey}:${title.slice(0, 24)}`
      if (!force && Date.now() - (kv.getNumber(key) ?? 0) < REPEAT_MS) continue
      kv.set(key, Date.now())
      await Notifications.scheduleNotificationAsync({
        content: { body, data: { pubkey: p.pubkey }, title: force ? `Test: ${title.replace('from liquidation', 'from liq')}` : title },
        trigger: { channelId: 'liq' },
      })
      sent.push(`${title}. ${body}`)
    }
  }
  if (!sent.length) {
    if (!force) return [`${positions.length} position(s) checked, nothing to warn about.`]
    const n = positions.reduce((a, b) => (b.distancePct < a.distancePct ? b : a), positions[0])
    const title = n ? `Test: ${n.market} ${n.side} ${n.distancePct.toFixed(0)}% from liq` : 'Test: notifications work'
    const body = n ? `Alerts at under ${thresholdPct}%. Liq ${px(n.liqPrice)}, now ${px(n.markPrice)}` : 'No open positions to watch for this wallet.'
    await Notifications.scheduleNotificationAsync({ content: { body, data: { pubkey: n?.pubkey }, title }, trigger: { channelId: 'liq' } })
    sent.push(`${title}. ${body}`)
  }
  kv.set('lastCheck', Date.now())
  return sent
}

async function notify(force: boolean, body: string) {
  if (!force) return [body]
  await Notifications.scheduleNotificationAsync({ content: { body, title: 'Test: notifications work' }, trigger: { channelId: 'liq' } })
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
  await Notifications.setNotificationChannelAsync('liq', {
    importance: Notifications.AndroidImportance.HIGH,
    name: 'Liquidation alarms',
  })
  const { status } = await Notifications.requestPermissionsAsync()
  if (!(await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 })
  return status
}
