import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Notifications from 'expo-notifications'
import { Pressable, Text, Vibration, View } from 'react-native'
import Animated, { FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { getPositions, verifyArm } from './api'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session'
import { executeWalletSignIn } from '@/features/wallet/util/execute-wallet-sign-in'
import { ellipsify } from '@/features/wallet/util/ellipsify'

import { Badge, Btn, C, Card, Label, Screen, Segmented, T, Toggle } from '@/features/ui/kit'
import { AlertTrack } from '@/features/ui/price-track'
import { alarmOff, isAlarmOn, readCheckLog, runCheck, setupAlarm } from './alarm'
import { px } from './risk'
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
  const [hist, setHist] = useState(readCheckLog)
  const [nudge, setNudge] = useState(0)
  useFocusEffect(
    useCallback(() => {
      setLast(kv.getNumber('lastCheck') ?? 0)
      setHist(readCheckLog())
    }, []),
  )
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
      if (st === 'granted') {
        say('Alarm is on')
        // first check right away, so "Last check" and Recent checks are real from the start
        void runCheck().then(() => {
          setLast(kv.getNumber('lastCheck') ?? 0)
          setHist(readCheckLog())
        }, () => {})
      }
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
      setHist(readCheckLog())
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
      if (await needsPermission()) {
        setNudge((k) => k + 1)
        say('Allow notifications to switch the alarm on', false)
        return setAsk(true)
      }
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
  const lead = q.data?.positions.length ? [...q.data.positions].sort((a, b) => a.distancePct - b.distancePct)[0] : null
  const pa = lead ? (lead.side === 'long' ? lead.liqPrice / (1 - s.thresholdPct / 100) : lead.liqPrice / (1 + s.thresholdPct / 100)) : 0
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
        <Pressable disabled={!owner} onPress={() => void toggle()} style={{ alignItems: 'center', alignSelf: 'stretch', backgroundColor: C.cardHi, borderRadius: 16, flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, minHeight: 60, paddingHorizontal: 16 }}>
          <Text style={T.h2}>Alarm</Text>
          <Toggle disabled={!owner} nudge={nudge} on={on} onPress={() => void toggle()} />
        </Pressable>
      </Card>

      {ask ? (
        <Attn key={nudge}>
        <Card style={{ backgroundColor: C.cardHi }}>
          <Text style={T.h2}>Allow notifications</Text>
          <Text style={T.body}>Liq Alarm needs notifications to wake your phone when a position gets close to liquidation. You choose on the next screen.</Text>
          <Btn onPress={() => void allow()}>Allow notifications</Btn>
          <Btn kind="ghost" onPress={() => { setAsk(false); setPendingTest(false) }}>
            Not now
          </Btn>
        </Card>
        </Attn>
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
        {lead ? (
          <>
            <AlertTrack p={lead} pct={s.thresholdPct} />
            <Text style={T.small}>
              {lead.distancePct < s.thresholdPct
                ? `${lead.market} is already ${lead.distancePct.toFixed(1)}% from liquidation, inside your ${s.thresholdPct}% line. You would be alerted now.`
                : `You get an alert if ${lead.market} falls to ${px(pa)}. Now it is ${lead.distancePct.toFixed(1)}% from liquidation.`}
            </Text>
          </>
        ) : (
          <Text style={T.small}>{`Alert when the price is within ${s.thresholdPct}% of liquidation.`}</Text>
        )}
        <Segmented onChange={(v) => $settings.set({ ...s, thresholdPct: v })} options={[5, 10, 15, 20]} value={s.thresholdPct} />
        <Text style={[T.h2, { marginTop: 4 }]}>Crowd alert</Text>
        <Text style={T.small}>{`Alert when the price is within ${s.crowdPct}% of a big cluster of other traders' liquidations.`}</Text>
        <Segmented onChange={(v) => $settings.set({ ...s, crowdPct: v })} options={[1, 3, 5, 10]} value={s.crowdPct} />
      </Card>

      <Card>
        <Text style={T.h2}>Test your alarm</Text>
        <Text style={T.small}>{`Sends a real notification now for ${owner ? ellipsify(owner) : 'the address you watch'}, so you know alerts reach you.`}</Text>
        <Btn icon="notifications" onPress={test}>
          Test alarm now
        </Btn>
      </Card>

      <Card style={{ gap: 12 }}>
        <Label>Recent checks</Label>
        {hist.length ? (
          hist.map((h) => (
            <View key={h.t} style={{ alignItems: 'center', flexDirection: 'row', gap: 12, minHeight: 36 }}>
              <Ionicons color={h.alerts ? C.amber : C.green} name={h.alerts ? 'alert-circle' : 'checkmark-circle'} size={20} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.text, fontSize: 14, fontWeight: '600' }}>
                  {h.test ? 'Test' : 'Background check'}
                  {h.closest != null ? `, closest ${h.closest.toFixed(1)}%` : ', no positions'}
                </Text>
                <Text style={T.small}>{h.test ? 'Notification sent' : h.alerts ? `${h.alerts} alert sent` : 'All clear'}</Text>
              </View>
              <Text style={T.small}>{ago(h.t)}</Text>
            </View>
          ))
        ) : (
          <Text style={T.small}>No checks yet. Android runs the first one within about 15 minutes after you switch the alarm on, or tap Test alarm now.</Text>
        )}
        {hist.length ? <Text style={T.small}>Android runs background checks about every 15 minutes, later in battery saver.</Text> : null}
      </Card>
    </Screen>
  )
}

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000)
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`
}

/** Wraps a card that needs the user's attention: it pops in and an accent ring fades out. */
function Attn({ children }: { children: React.ReactNode }) {
  const sc = useSharedValue(0.94)
  const ring = useSharedValue(1)
  useEffect(() => {
    sc.value = withSpring(1, { damping: 9, stiffness: 160 })
    ring.value = withSequence(withTiming(1, { duration: 500 }), withTiming(0, { duration: 900 }))
  }, [sc, ring])
  const st = useAnimatedStyle(() => ({ transform: [{ scale: sc.value }] }))
  const rs = useAnimatedStyle(() => ({ opacity: ring.value }))
  return (
    <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOut.duration(160)} style={st}>
      {children}
      <Animated.View pointerEvents="none" style={[{ borderColor: C.accent, borderRadius: 20, borderWidth: 3, bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 }, rs]} />
    </Animated.View>
  )
}
