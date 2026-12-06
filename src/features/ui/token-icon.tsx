import Ionicons from '@expo/vector-icons/Ionicons'
import { Text, View } from 'react-native'
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg'

import { C } from './kit'

/** Round token badge for the Jupiter Perps markets (SOL, BTC, ETH). */
export function TokenIcon({ market, size = 32 }: { market: string; size?: number }) {
  const base = { alignItems: 'center', borderColor: C.card, borderRadius: size / 2, borderWidth: 2, height: size, justifyContent: 'center', width: size } as const
  if (market === 'BTC')
    return (
      <View accessibilityLabel="BTC" style={[base, { backgroundColor: '#F7931A' }]}>
        <Ionicons color="#fff" name="logo-bitcoin" size={size * 0.6} />
      </View>
    )
  if (market === 'SOL')
    return (
      <View accessibilityLabel="SOL" style={[base, { backgroundColor: '#0B0F17' }]}>
        <Svg height={size * 0.5} viewBox="0 0 20 16" width={size * 0.5}>
          <Defs>
            <LinearGradient id="sol" x1="0" x2="1" y1="1" y2="0">
              <Stop offset="0" stopColor="#9945FF" />
              <Stop offset="1" stopColor="#14F195" />
            </LinearGradient>
          </Defs>
          <Path d="M3.5 11.6h14.2l-2.2 2.4H1.3zM3.5 1.9h14.2l-2.2 2.4H1.3zM15.5 6.7H1.3l2.2-2.4h14.2z" fill="url(#sol)" />
        </Svg>
      </View>
    )
  return (
    <View accessibilityLabel={market} style={[base, { backgroundColor: '#627EEA' }]}>
      <Text style={{ color: '#fff', fontSize: size * 0.34, fontWeight: '800' }}>{market.slice(0, 3)}</Text>
    </View>
  )
}
