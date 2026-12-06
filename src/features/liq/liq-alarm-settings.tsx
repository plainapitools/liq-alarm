import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Notifications from 'expo-notifications'
import { Text, Vibration, View } from 'react-native'
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated'
import { getPositions, verifyArm } from './api'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session'
import { executeWalletSignIn } from '@/features/wallet/util/execute-wallet-sign-in'
import { ellipsify } from '@/features/wallet/util/ellipsify'

import { Badge, Btn, C, Card, Label, Screen, Segmented, T, Toggle } from '@/features/ui/kit'
import { alarmOff, isAlarmOn, runCheck, setupAlarm } from './alarm'
import { useOwner } from './use-owner'
import { $armed, $settings, kv, useArmed, useSettings } from './store'
import { formatError } from '@/features/wallet/util/format-error'

export function LiqAlarmSettings() {
  const s = useSettings()
  const [log, setLog] = useState('')
  const { account, signIn } = useMobileWallet()
  const { cluster } = useAppCluster()
  const armed = useArmed()
  const { isOwn, owner } = useOwner()
  const qc = useQueryClient()
  const [pendingTest, setPendingTest] = useState(false)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const [last, setLast] = useState(0)
  useFocusEffect(useCallback(() => setLast(kv.getNumber('lastCheck') ?? 0), []))
  const lastOn = useRef(0)
  const say = (t: string, ok = true) => {
    setToast({ ok, text: t })
    setTimeout(() => setToast(null), 2400)
  }
  const [on, setOn] = useState(false)
  const [ask, setAsk] = useState(false)
  useEffect(() => {
    isAlarmOn().then(setOn, () => {})
  }, [])
  async function arm() {
    if (!account) return setLog('Connect a wallet on Home first.'), false
    try {
      const r = await executeWalletSignIn({
        account,
        cluster: cluster.id,
        session: createSignInSession(),
        signIn,
        statement: 'Arm Liq Alarm for this wallet. This signature only proves you own the wallet. It moves no funds.',
      })
      const address = account.address.toString()
      // The wallet kit hands back the base64 strings from MWA as UTF-8 bytes, so decoding as text gives base64 again.
      const signature = new TextDecoder().decode(r.signature)
      // The backend checks the ed25519 signature and stores nothing.
      const { ok } = await verifyArm(address, new TextDecoder().decode(r.signedMessage), signature)
      if (!ok) throw new Error('Signature could not be verified.')
      $armed.set({ address, at: Date.now(), signature })
      setLog('')
      return true
    } catch (e) {
      setLog(formatError(e))
      return false
    }
  }
  // Ask in our own words first, then the Android dialog.
  const needsPermission = async () => {
    const p = await Notifications.getPermissionsAsync()
    return !p.granted
  }
  const turnOn = async () => {
    try {
      const st = await setupAlarm()
      setOn(await isAlarmOn())
      setAsk(false)
      lastOn.current = Date.now()
      setLog(st === 'granted' ? '' : 'Notifications are blocked. Turn them on in Settings.')
      if (st === 'granted') say('Alarm is on')
      return st === 'granted'
    } catch (e) {
      setLog(formatError(e))
      return false
    }
  }
  const runTest = async () => {
    try {
      const r = await runCheck(true)
      void r
      setLast(Date.now())
      say('Test alert sent. Check your notifications')
      void qc.invalidateQueries({ queryKey: ['positions'] })
    } catch (e) {
      say(formatError(e), false)
    }
  }
  // One tap does the next missing step: sign (own wallet), allow notifications, then switch on.
  const toggle = async () => {
    if (Date.now() - lastOn.current < 1200) return // ignore a stray second tap right after switching on
    Vibration.vibrate(12)
    try {
      if (on) {
        await alarmOff()
        setOn(false)
        return setLog('')
      }
      if (isOwn && !armed && !(await arm())) return
      if (await needsPermission()) return setAsk(true)
      await turnOn()
    } catch (e) {
      setLog(formatError(e))
    }
  }
  const test = async () => {
    Vibration.vibrate(12)
    if (await needsPermission()) {
      setPendingTest(true)
      return setAsk(true)
    }
    await setupAlarm()
    setOn(await isAlarmOn())
    await runTest()
  }
  const allow = async () => {
    const ok = await turnOn()
    if (pendingTest) {
      setPendingTest(false)
      if (ok) await runTest()
    }
  }

  const q = useQuery({ enabled: !!owner, queryFn: () => getPositions(owner!), queryKey: ['positions', owner], refetchInterval: 60_000 })
  const n = q.data?.positions.length ?? 0
  const status = on
    ? n
      ? `Watching ${n} position${n === 1 ? '' : 's'}, checks about every 15 min`
      : 'Watching this address, checks about every 15 min'
    : ask
      ? 'Allow notifications below to switch on'
      : !owner
        ? 'Pick a wallet or trader first'
        : isOwn && !armed
          ? 'Switching on asks you to sign once'
          : 'Turn on to get alerts before liquidation'
  const lastText = last ? `Last check ${Math.max(1, Math.round((Date.now() - last) / 60000))} min ago` : 'No check yet'

  return (
    <Screen resetKey={owner} title="Alarm" toast={toast}>
      <Card style={{ alignItems: 'center', gap: 12, overflow: 'hidden', paddingVertical: 24 }}>
        <View style={{ alignItems: 'center', backgroundColor: on ? C.green + '26' : C.cardHi, borderRadius: 52, height: 104, justifyContent: 'center', width: 104 }}>
          <View style={{ alignItems: 'center', backgroundColor: on ? C.green + '33' : C.bg, borderRadius: 38, height: 76, justifyContent: 'center', width: 76 }}>
            <Ionicons color={on ? C.green : C.muted} name={on ? 'shield-checkmark' : 'shield-outline'} size={44} />
          </View>
        </View>
        <Text style={{ color: C.text, fontSize: 24, fontWeight: '800' }}>{on ? "You're protected" : 'Alarm is off'}</Text>
        <Text style={[T.body, { color: C.muted, textAlign: 'center' }]}>{status}</Text>
        {on ? <Text style={[T.small, { textAlign: 'center' }]}>{lastText}</Text> : null}
        {!isOwn && owner ? <Text style={[T.small, { textAlign: 'center' }]}>Watch-only. Connect your own wallet on Home to arm it too.</Text> : null}
        {log ? <Text style={{ color: C.amber, fontSize: 14, textAlign: 'center' }}>{log}</Text> : null}
        <View style={{ alignItems: 'center', alignSelf: 'stretch', backgroundColor: C.cardHi, borderRadius: 16, flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingHorizontal: 16 }}>
          <Text style={T.h2}>Alarm</Text>
          <Toggle disabled={!owner} on={on} onPress={() => void toggle()} />
        </View>
      </Card>

      {ask ? (
        <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOut.duration(160)}>
        <Card style={{ backgroundColor: C.cardHi }}>
          <Text style={T.h2}>Allow notifications</Text>
          <Text style={T.body}>Liq Alarm needs notifications to wake your phone when a position gets close to liquidation. You choose on the next screen.</Text>
          <Btn onPress={() => void allow()}>Allow notifications</Btn>
          <Btn kind="ghost" onPress={() => { setAsk(false); setPendingTest(false) }}>
            Not now
          </Btn>
        </Card>
        </Animated.View>
      ) : null}

      {isOwn ? (
        <Card>
          <Label>Wallet check</Label>
          {armed ? <Badge color={C.green} icon="shield-checkmark">{`ARMED ${ellipsify(armed.address)}`}</Badge> : null}
          <Text style={T.small}>{armed ? 'Signature verified. No funds move.' : 'Sign once to prove you own this wallet. No funds move.'}</Text>
          <Btn compact kind={armed ? 'secondary' : 'primary'} onPress={arm}>
            {armed ? 'Sign again' : 'Arm with wallet'}
          </Btn>
        </Card>
      ) : null}

      <Card>
        <Text style={T.h2}>Liquidation alert</Text>
        <Text style={T.small}>{`Alert when the price is within ${s.thresholdPct}% of liquidation.`}</Text>
        <Segmented onChange={(v) => $settings.set({ ...s, thresholdPct: v })} options={[5, 10, 15, 20]} value={s.thresholdPct} />
        <Text style={[T.h2, { marginTop: 4 }]}>Crowd alert</Text>
        <Text style={T.small}>{`Alert when the price is within ${s.crowdPct}% of a big cluster of other traders' liquidations.`}</Text>
        <Segmented onChange={(v) => $settings.set({ ...s, crowdPct: v })} options={[1, 3, 5, 10]} value={s.crowdPct} />
      </Card>

      <Card>
        <Label>Watching</Label>
        <Text style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>{owner ? ellipsify(owner) : 'Nothing yet. Connect a wallet or pick a trader on Home.'}</Text>
        <Btn compact icon="notifications" kind="secondary" onPress={test}>
          Test alarm now
        </Btn>
        <Text style={T.small}>Android runs background checks about every 15 minutes, later in battery saver.</Text>
      </Card>
    </Screen>
  )
}
