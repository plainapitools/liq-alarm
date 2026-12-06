import { Button } from 'heroui-native/button'
import { Card } from 'heroui-native/card'
import { Input } from 'heroui-native/input'
import { useEffect, useState } from 'react'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { Text } from 'react-native'
import { verifyArm } from './api'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createSignInSession } from '@/features/wallet/util/create-sign-in-session'
import { executeWalletSignIn } from '@/features/wallet/util/execute-wallet-sign-in'
import { ellipsify } from '@/features/wallet/util/ellipsify'

import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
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
  const num = (k: 'thresholdPct' | 'crowdPct') => (t: string) => {
    const n = parseFloat(t)
    if (n > 0) $settings.set({ ...s, [k]: n })
  }

  return (
    <ShellUiPage>
      <Card className="gap-2 p-5">
        <Text className="text-lg font-bold text-neutral-900 dark:text-white">Arm alarm with your wallet</Text>
        <Text className="text-muted">Sign a short Sign-In With Solana message. Our server checks the signature, so we know you control this wallet. Nothing is stored, no funds move. Works even with no positions.</Text>
        {armed ? <Text className="font-semibold text-green-600">{`Alarm armed by ${ellipsify(armed.address)} (signature verified)`}</Text> : null}
        <Button onPress={arm}>{armed ? 'Sign again' : 'Arm alarm'}</Button>
      </Card>
      <Card className="gap-2 p-5">
        <Text className="text-neutral-900 dark:text-white">Warn me when liquidation is closer than (%)</Text>
        <Input defaultValue={String(s.thresholdPct)} keyboardType="decimal-pad" onChangeText={num('thresholdPct')} />
        <Text className="text-neutral-900 dark:text-white">Warn me when price is within (%) of one of the 3 biggest crowd levels</Text>
        <Input defaultValue={String(s.crowdPct)} keyboardType="decimal-pad" onChangeText={num('crowdPct')} />
        <Text className="text-muted">
          Android runs the background check about every 15 minutes at best, not in real time. It can be later when the phone is in battery saver.
        </Text>
        <Text className="text-muted">{owner ? `Watching ${ellipsify(owner)}` : 'Not watching anything yet. Connect a wallet or pick a trader on Home.'}</Text>
        {on ? <Text className="font-semibold text-green-600">Alarm on (checks about every 15 min)</Text> : null}
        <Button
          onPress={async () => {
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
          }}
          variant={on ? 'outline' : 'primary'}
        >
          {on ? 'Turn alarm off' : 'Turn alarm on'}
        </Button>
        <Button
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
          variant="outline"
        >
          Test alarm now
        </Button>
        {log ? <Text className="text-neutral-700 dark:text-neutral-300">{log}</Text> : null}
      </Card>
      <Card className="gap-2 p-5">
        <Text className="text-neutral-900 dark:text-white">Developer option, off by default. Lets the action sheet build a transaction for a watched (not owned) position, to show the wallet sign sheet in a demo. The wallet cannot sign for an address it does not own.</Text>
        <Button onPress={() => $settings.set({ ...s, devSign: !s.devSign })} variant={s.devSign ? 'danger' : 'outline'}>
          {s.devSign ? 'Dev signing (testing only): ON' : 'Dev signing (testing only): off'}
        </Button>
      </Card>
      <LiqAttribution />
    </ShellUiPage>
  )
}
