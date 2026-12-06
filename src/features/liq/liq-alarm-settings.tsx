import { useEffect, useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Switch, Text, View } from 'react-native'
import { verifyArm } from './api'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session'
import { executeWalletSignIn } from '@/features/wallet/util/execute-wallet-sign-in'
import { ellipsify } from '@/features/wallet/util/ellipsify'

import { Badge, Btn, C, Card, Label, Screen, Segmented, T } from '@/features/ui/kit'
import { alarmOff, isAlarmOn, runCheck, setupAlarm } from './alarm'
import { LiqAttribution } from './liq-attribution'
import { useOwner } from './use-owner'
import { $armed, $settings, useArmed, useSettings } from './store'
import { formatError } from '@/features/wallet/util/format-error'

export function LiqAlarmSettings() {
  const s = useSettings()
  const [log, setLog] = useState('')
  const { account, signIn } = useMobileWallet()
  const { cluster } = useAppCluster()
  const armed = useArmed()
  const { owner } = useOwner()
  const [on, setOn] = useState(false)
  useEffect(() => {
    isAlarmOn().then(setOn, () => {})
  }, [])
  async function arm() {
    if (!account) return setLog('Connect a wallet on the Wallet tab first.')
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
      await setupAlarm()
      setLog('')
    } catch (e) {
      setLog(formatError(e))
    }
  }
  const toggle = async () => {
    try {
      if (on) {
        await alarmOff()
        setOn(false)
        return setLog('Alarm off.')
      }
      const st = await setupAlarm()
      setOn(await isAlarmOn())
      setLog(st === 'granted' ? '' : 'Notification permission denied.')
    } catch (e) {
      setLog(formatError(e))
    }
  }

  return (
    <Screen title="Alarm">
      <Card>
        <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={T.h2}>Background alarm</Text>
            <Text style={{ color: on ? C.green : C.muted, fontSize: 14, fontWeight: '700' }}>{on ? 'On, checks about every 15 min' : 'Off'}</Text>
          </View>
          <Switch
            accessibilityLabel="Background alarm"
            ios_backgroundColor={C.border}
            onValueChange={() => void toggle()}
            style={{ transform: [{ scale: 1.25 }] }}
            thumbColor={on ? C.text : C.muted}
            trackColor={{ false: '#273244', true: C.green }}
            value={on}
          />
        </View>
        {armed ? (
          <Badge color={C.green} icon="shield-checkmark">{`ARMED  ${ellipsify(armed.address)}`}</Badge>
        ) : (
          <Badge color={C.muted} icon="shield-outline">NOT ARMED</Badge>
        )}
        <Text style={T.small}>
          {armed ? 'Signature verified. No funds move.' : 'Arm with one wallet signature. It proves you own the wallet and moves no funds.'}
        </Text>
        <Btn kind={armed ? 'secondary' : 'primary'} onPress={arm}>
          {armed ? 'Sign again' : 'Arm alarm'}
        </Btn>
      </Card>

      <Card>
        <View style={{ gap: 4 }}>
          <Text style={T.h2}>Warn me when liquidation is closer than</Text>
        </View>
        <Segmented onChange={(v) => $settings.set({ ...s, thresholdPct: v })} options={[5, 10, 15, 20]} value={s.thresholdPct} />
        <View style={{ gap: 4, marginTop: 4 }}>
          <Text style={T.h2}>Crowd alert when price is within</Text>
          <Text style={T.small}>of one of the 3 biggest crowd levels</Text>
        </View>
        <Segmented onChange={(v) => $settings.set({ ...s, crowdPct: v })} options={[1, 3, 5, 10]} value={s.crowdPct} />
      </Card>

      <Card>
        <View style={{ gap: 4 }}>
          <Label>Watching</Label>
          <Text style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>{owner ? ellipsify(owner) : 'Nothing yet. Connect a wallet or pick a trader on Home.'}</Text>
        </View>
        <Btn
          icon="notifications"
          kind="secondary"
          onPress={async () => {
            try {
              await setupAlarm()
              setOn(await isAlarmOn())
              setLog('Checking real data...')
              setLog((await runCheck(true)).join('\n'))
            } catch (e) {
              setLog(formatError(e))
            }
          }}
        >
          Test alarm now
        </Btn>
        {log ? <Text style={{ color: C.text, fontSize: 14, lineHeight: 20 }}>{log}</Text> : null}
        <Text style={T.small}>Android runs background checks about every 15 minutes at best, later in battery saver.</Text>
      </Card>

      <Card>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>Dev signing (testing only)</Text>
            <Text style={T.small}>Lets the sheet build a transaction for a watched position, to demo the wallet sign screen. Off by default.</Text>
          </View>
          <Switch
            accessibilityLabel="Dev signing"
            onValueChange={(v) => $settings.set({ ...s, devSign: v })}
            style={{ transform: [{ scale: 1.25 }] }}
            thumbColor={s.devSign ? C.text : C.muted}
            trackColor={{ false: '#273244', true: C.red }}
            value={s.devSign}
          />
        </View>
      </Card>
      <LiqAttribution />
    </Screen>
  )
}
