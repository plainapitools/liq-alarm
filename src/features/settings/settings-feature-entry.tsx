import { useFocusEffect } from 'expo-router'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback, useState } from 'react'
import { useRouter } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, Pressable, Switch, Text, View } from 'react-native'

import { $settings, useSettings } from '@/features/liq/store'
import { Badge, Btn, C, Card, Collapsible, Label, NUM, Screen, T } from '@/features/ui/kit'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { isWalletConnectionCanceled } from '@/features/wallet/ui/wallet-ui-connect-button'
import { formatError } from '@/features/wallet/util/format-error'
import packageJson from '../../../package.json'

export function SettingsFeatureEntry() {
  const { account, connect, disconnect } = useMobileWallet()
  const s = useSettings()
  const [taps, setTaps] = useState(0)
  const router = useRouter()
  const [connecting, setConnecting] = useState(false)
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null)
  const say = (text: string, ok: boolean) => {
    setToast({ ok, text })
    setTimeout(() => setToast(null), 3000)
  }
  const doConnect = async () => {
    setConnecting(true)
    try {
      await connect()
    } catch (e) {
      say(isWalletConnectionCanceled(e) ? 'Connection cancelled. Nothing was shared.' : formatError(e), false)
    } finally {
      setConnecting(false)
    }
  }
  const [perm, setPerm] = useState<'granted' | 'denied' | 'ask' | null>(null)
  useFocusEffect(
    useCallback(() => {
      Notifications.getPermissionsAsync().then((p) => setPerm(p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'denied'))
    }, []),
  )

  return (
    <Screen title="Settings" toast={toast}>
      <Card style={{ gap: 14, padding: 16 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 14 }}>
          <View style={{ alignItems: 'center', backgroundColor: (account ? C.green : C.muted) + '24', borderRadius: 18, height: 56, justifyContent: 'center', width: 56 }}>
            <Ionicons color={account ? C.green : C.muted} name="wallet" size={28} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: C.text, fontSize: 20, fontWeight: '800' }}>{account ? (account.label ?? 'Wallet') : 'No wallet yet'}</Text>
            <Text style={T.small}>{account ? ellipsify(account.address) : 'Connect to watch your own positions'}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Badge color={account ? C.green : C.muted} icon={account ? 'checkmark-circle' : 'ellipse-outline'}>{account ? 'CONNECTED' : 'NOT CONNECTED'}</Badge>
          {perm ? <Badge color={perm === 'granted' ? C.green : C.amber} icon={perm === 'granted' ? 'notifications' : 'notifications-off-outline'}>{perm === 'granted' ? 'ALERTS ALLOWED' : perm === 'ask' ? 'ALERTS NOT ASKED' : 'ALERTS BLOCKED'}</Badge> : null}
        </View>
        {account ? (
          <Btn compact kind="secondary" onPress={() => void disconnect()}>
            Disconnect wallet
          </Btn>
        ) : (
          <Btn busy={connecting} compact onPress={() => void doConnect()}>
            Connect wallet
          </Btn>
        )}
      </Card>

      <View style={{ gap: 10, marginTop: 8 }}>
        <Label>Alerts</Label>
        <Card style={{ gap: 4, padding: 8 }}>
          <ListRow icon="options-outline" onPress={() => router.navigate('/alarm')} sub="Pick when Liq Alarm warns you" title="Alarm settings" />
          <ListRow icon="settings-outline" onPress={() => void Linking.openSettings()} sub={perm === 'granted' ? 'Sound and lock screen' : 'Allow notifications for Liq Alarm'} title="System notifications" />
        </Card>
      </View>

      <View style={{ gap: 10, marginTop: 8 }}>
        <Label>About</Label>
        <Card style={{ gap: 4, padding: 8 }}>
          <ListRow icon="pricetag-outline" onPress={() => setTaps(taps + 1)} right={<Text style={{ ...NUM, color: C.muted, fontSize: 14 }}>{packageJson.version}</Text>} title="Version" />
          <ListRow icon="logo-github" onPress={() => void Linking.openURL('https://github.com/plainapitools/liq-alarm')} title="Source code" />
          <ListRow icon="lock-closed-outline" sub="Watched addresses and alarm settings stay on this phone. No account, no tracking. Prices by CoinGecko." title="Stays on your phone" />
        </Card>
      </View>

      {__DEV__ || taps >= 7 ? (
      <Card style={{ gap: 0, paddingVertical: 14 }}>
        <Collapsible flat title="Developer">
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>Dev signing (testing only)</Text>
              <Text style={T.small}>Lets the Close sheet build a transaction for a watched position, to demo the wallet sign screen. Off by default.</Text>
            </View>
            <Switch
              accessibilityLabel="Dev signing"
              onValueChange={(v) => $settings.set({ ...s, devSign: v })}
              style={{ transform: [{ scale: 1.3 }] }}
              thumbColor={s.devSign ? C.text : C.muted}
              trackColor={{ false: '#273244', true: C.red }}
              value={s.devSign}
            />
          </View>
        </Collapsible>
      </Card>
      ) : null}
    </Screen>
  )
}

/** One row of a grouped list: icon, title, optional second line, optional right side; tappable when onPress is set. */
function ListRow({ icon, iconColor = C.accent, onPress, right, sub, title }: { icon: React.ComponentProps<typeof Ionicons>['name']; iconColor?: string; onPress?: () => void; right?: React.ReactNode; sub?: string; title: string }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', backgroundColor: pressed ? C.cardHi : 'transparent', borderRadius: 14, flexDirection: 'row', gap: 12, minHeight: 56, paddingHorizontal: 8 })}>
      <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 12, height: 40, justifyContent: 'center', width: 40 }}>
        <Ionicons color={iconColor} name={icon} size={21} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{title}</Text>
        {sub ? <Text style={T.small}>{sub}</Text> : null}
      </View>
      {right ? <View style={{ alignItems: 'center', alignSelf: 'center' }}>{right}</View> : (onPress ? <Ionicons color={C.muted} name="chevron-forward" size={18} /> : null)}
    </Pressable>
  )
}
