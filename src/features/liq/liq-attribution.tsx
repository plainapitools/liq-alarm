import { Linking, Text } from 'react-native'

import { C } from '@/features/ui/kit'

export const LiqAttribution = () => (
  <Text
    accessibilityRole="link"
    onPress={() => void Linking.openURL('https://www.coingecko.com')}
    style={{ color: C.muted, fontSize: 13, paddingVertical: 14, textAlign: 'center' }}
  >
    Price data by CoinGecko
  </Text>
)
