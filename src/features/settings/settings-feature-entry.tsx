import { useFocusEffect } from 'expo-router'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback, useState } from 'react'
import Ionicons from '@expo/vector-icons/Ionicons'
import { Linking, Pressable, Switch, Text, View } from 'react-native'

import { $settings, useSettings } from '@/features/liq/store'
import { Badge, Btn, C, Card, Collapsible, Label, Row, Screen, T } from '@/features/ui/kit'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import packageJson from '../../../package.json'

export function SettingsFeatureEntry() {
  const { account, connect, disconnect } = useMobileWallet()
  const s = useSettings()
  const [taps, setTaps] = useState(0)
  const [perm, setPerm] = useState<'granted' | 'denied' | 'ask' | null>(null)
  useFocusEffect(
    useCallback(() => {
      Notifications.getPermissionsAsync().then((p) => setPerm(p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'denied'))
    }, []),
  )

  return (
    <Screen title="Settings">
      <Card style={{ gap: 14 }}>
        <Label>Wallet</Label>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 14, height: 48, justifyContent: 'center', width: 48 }}>
            <Ionicons color={account ? C.green : C.muted} name="wallet-outline" size={24} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{account ? account.label ?? 'Wallet' : 'Not connected'}</Text>
            <Text style={T.small}>{account ? ellipsify(account.address) : 'Connect to watch your own positions'}</Text>
          </View>
        </View>
        {account ? (
          <Btn compact kind="secondary" onPress={() => void disconnect()}>
            Disconnect wallet
          </Btn>
        ) : (
          <Btn compact onPress={() => void connect()}>
            Connect wallet
          </Btn>
        )}
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
          <Label>Notifications</Label>
          {perm ? <Badge color={perm === 'granted' ? C.green : C.amber}>{perm === 'granted' ? 'ALLOWED' : perm === 'ask' ? 'NOT ASKED' : 'BLOCKED'}</Badge> : null}
        </View>
        <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
          <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 14, height: 48, justifyContent: 'center', width: 48 }}>
            <Ionicons color={perm === 'granted' ? C.green : C.amber} name={perm === 'granted' ? 'notifications' : 'notifications-off-outline'} size={24} />
          </View>
          <Text style={{ color: C.text, flex: 1, fontSize: 15, lineHeight: 21 }}>
            {perm === 'granted' ? 'Alarm alerts can reach your lock screen.' : 'Switch the alarm on in the Alarm tab and Android will ask.'}
          </Text>
        </View>
        <LinkRow icon="settings-outline" onPress={() => void Linking.openSettings()} text="Open system settings" />
      </Card>

      <Card style={{ gap: 12 }}>
        <Label>About</Label>
        <Pressable accessibilityHint="Tap 7 times for developer options" onPress={() => setTaps(taps + 1)}>
          <Row icon="pricetag-outline" k="Version" v={packageJson.version} />
        </Pressable>
        <LinkRow icon="logo-github" onPress={() => void Linking.openURL('https://github.com/plainapitools/liq-alarm')} text="Source code on GitHub" />
        <Text style={T.small}>Watched addresses and alarm settings stay on this phone. Prices by CoinGecko.</Text>
      </Card>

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

/** Tappable row: icon tile, label, arrow. Used instead of a bare underlined link. */
function LinkRow({ icon, onPress, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void; text: string }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => ({ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 14, flexDirection: 'row', gap: 12, minHeight: 52, opacity: pressed ? 0.8 : 1, paddingHorizontal: 14 })}>
      <Ionicons color={C.accent} name={icon} size={22} />
      <Text style={{ color: C.text, flex: 1, fontSize: 15, fontWeight: '700' }}>{text}</Text>
      <Ionicons color={C.muted} name="open-outline" size={18} />
    </Pressable>
  )
}
