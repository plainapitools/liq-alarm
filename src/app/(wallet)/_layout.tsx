import { Stack } from 'expo-router/stack'

export default function Layout() {
  return <Stack screenOptions={{ animation: 'fade', contentStyle: { backgroundColor: '#0A0E14' }, headerShown: false }} />
}
