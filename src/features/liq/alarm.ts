import * as BackgroundTask from 'expo-background-task'
import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'

import { getCrowd, getPositions } from './api'
import { $alarmOwner, $settings, kv } from './store'
import { crowdBetween, crowdSentence, px } from './risk'

const TASK = 'liq-alarm-check'
const BIG_USD = 5_000_000 // a "big" crowd cluster
const REPEAT_MS = 6 * 3600_000 // don't repeat the same alert within 6h (background runs only)

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
})

/** Runs one check against the owner we last looked at. force=true skips the repeat guard (Test button). */
export async function runCheck(force = false): Promise<string[]> {
  const owner = $alarmOwner.get()
  if (!owner) return ['No wallet selected yet.']
  const { thresholdPct, crowdPct } = $settings.get()
  const { positions } = await getPositions(owner)
  const sent: string[] = []
  for (const p of positions) {
    const alerts: string[] = []
    if (p.distancePct < thresholdPct)
      alerts.push(`${p.market} ${p.side} is ${p.distancePct.toFixed(1)}% from liquidation (liq ${px(p.liqPrice)}, mark ${px(p.markPrice)}).`)
    const crowd = await getCrowd(p.market).catch(() => null)
    const near = crowd && crowdBetween(p, crowd).find((l) => l.usd >= BIG_USD && Math.abs(l.distancePct) <= crowdPct)
    if (near) alerts.push(crowdSentence(p, near))
    for (const body of alerts) {
      const key = `sent:${p.pubkey}:${body.slice(0, 12)}`
      if (!force && Date.now() - (kv.getNumber(key) ?? 0) < REPEAT_MS) continue
      kv.set(key, Date.now())
      await Notifications.scheduleNotificationAsync({
        content: { body, data: { pubkey: p.pubkey }, title: 'Liq Alarm' },
        trigger: { channelId: 'liq' },
      })
      sent.push(body)
    }
  }
  if (!sent.length) sent.push(`${positions.length} position(s) checked, nothing to warn about.`)
  return sent
}

TaskManager.defineTask(TASK, async () => {
  try {
    await runCheck()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

export async function setupAlarm() {
  await Notifications.setNotificationChannelAsync('liq', {
    importance: Notifications.AndroidImportance.HIGH,
    name: 'Liquidation alarms',
  })
  const { status } = await Notifications.requestPermissionsAsync()
  if (!(await TaskManager.isTaskRegisteredAsync(TASK))) await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 })
  return status
}
