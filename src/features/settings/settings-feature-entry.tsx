import Constants from 'expo-constants'
import { Text } from 'react-native'

import { LiqAttribution } from '@/features/liq/liq-attribution'
import { C, Card, Row, Screen, T } from '@/features/ui/kit'
import packageJson from '../../../package.json'

export function SettingsFeatureEntry() {
  return (
    <Screen title="Settings">
      <Card>
        <Row k="App" v={Constants.expoConfig?.name ?? 'Liq Alarm'} />
        <Row k="Version" v={packageJson.version} />
        <Row k="Network" v="Solana mainnet" />
        <Row k="Positions" v="Jupiter Perps" />
        <Row k="Market data" v="CoinGecko" />
      </Card>
      <Text style={[T.small, { paddingHorizontal: 4 }]}>
        Liq Alarm stores nothing about you on a server. Watched addresses and alarm settings stay on this phone.
      </Text>
      <LiqAttribution />
    </Screen>
  )
}
