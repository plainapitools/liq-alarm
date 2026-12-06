import { Linking, Text } from 'react-native'

export const LiqAttribution = () => (
  <Text className="py-2 text-center text-muted" onPress={() => void Linking.openURL('https://www.coingecko.com')}>
    Price data by CoinGecko
  </Text>
)
