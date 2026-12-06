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
      <Card>
        <Label>Wallet</Label>
        <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{account ? `${account.label ?? 'Wallet'} · ${ellipsify(account.address)}` : 'Not connected'}</Text>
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

      <Card>
        <Label>Notifications</Label>
        {perm ? (
          <Badge color={perm === 'granted' ? C.green : C.amber} icon={perm === 'granted' ? 'checkmark-circle' : 'alert-circle'}>
            {perm === 'granted' ? 'ALLOWED' : perm === 'ask' ? 'NOT ASKED YET' : 'BLOCKED'}
          </Badge>
        ) : null}
        <Text style={T.small}>
          {perm === 'granted' ? 'Alarm alerts can reach your lock screen.' : 'Turn the alarm on from the Alarm tab to be asked, or change it in system settings.'}
        </Text>
        <Btn compact kind="secondary" onPress={() => void Linking.openSettings()}>
          Open system settings
        </Btn>
      </Card>

      <Card style={{ gap: 12 }}>
        <Label>About</Label>
        <Row icon="phone-portrait-outline" k="App" v={Constants.expoConfig?.name ?? 'Liq Alarm'} />
        <Pressable accessibilityHint="Tap 7 times for developer options" onPress={() => setTaps(taps + 1)}>
          <Row icon="pricetag-outline" k="Version" v={packageJson.version} />
        </Pressable>
        <Row icon="globe-outline" k="Network" v="Solana mainnet" />
        <Row icon="analytics-outline" k="Positions" v="Jupiter Perps" />
        <Row icon="stats-chart-outline" k="Market data" v="CoinGecko" />
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL('https://github.com/plainapitools/liq-alarm')}
          style={{ alignItems: 'center', flexDirection: 'row', gap: 6, minHeight: 44 }}
        >
          <Ionicons color={C.accent} name="logo-github" size={20} />
          <Text style={{ color: C.accent, fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' }}>Source code on GitHub</Text>
        </Pressable>
        <Text style={T.small}>Watched addresses and alarm settings stay on this phone.</Text>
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
