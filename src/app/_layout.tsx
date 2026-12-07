import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import { snooze } from '@/features/liq/alarm'
import { $selected, kv } from '@/features/liq/store'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Notifications from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect, type ComponentProps } from 'react'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'

export default function Layout() {
  return (
    <AppProviders>
      <AppTabs />
    </AppProviders>
  )
}

function AppTabs() {
  const { backgroundColor, mutedColor, tintColor } = useTheme()
  const router = useRouter()
  const last = Notifications.useLastNotificationResponse()
  const insets = useSafeAreaInsets()
  const { account } = useMobileWallet()

  // A connected wallet becomes the active source right away (drops a watched trader).
  useEffect(() => {
    if (account) $selected.set(null)
  }, [account?.address]) // eslint-disable-line react-hooks/exhaustive-deps

  // Tapping an alarm opens the confirm sheet for that position.
  useEffect(() => {
    if (last?.actionIdentifier === 'snooze') {
      // Each tap counts once: the same stored response comes back on every app start and must not re-snooze.
      const id = `${last.notification.request.identifier}:${last.notification.date}`
      if (kv.getString('snoozeHandled') !== id) {
        kv.set('snoozeHandled', id)
        snooze()
      }
      void Notifications.dismissNotificationAsync(last.notification.request.identifier)
      return
    }
    const pubkey = last?.notification.request.content.data?.pubkey
    if (typeof pubkey === 'string') router.navigate({ pathname: '/positions', params: { open: pubkey } })
  }, [last, router])

  const icon = (on: ComponentProps<typeof Ionicons>['name'], off: ComponentProps<typeof Ionicons>['name']) =>
    function TabIcon({ color, focused }: { color: unknown; focused: boolean }) {
      return <Ionicons color={color as string} name={focused ? on : off} size={24} />
    }

  return (
    <Tabs
      screenOptions={{
        animation: 'fade',
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: '#0D121A',
          borderTopColor: '#1F2937',
          height: 64 + insets.bottom,
          paddingBottom: insets.bottom + 6,
          paddingTop: 8,
        },
      }}
    >
      <Tabs.Screen name="(wallet)" options={{ tabBarIcon: icon('home', 'home-outline'), title: 'Home' }} />
      <Tabs.Screen name="positions" options={{ tabBarIcon: icon('analytics', 'analytics-outline'), title: 'Positions' }} />
      <Tabs.Screen name="alarm" options={{ tabBarIcon: icon('notifications', 'notifications-outline'), title: 'Alarm' }} />
      <Tabs.Screen name="settings" options={{ tabBarIcon: icon('settings', 'settings-outline'), title: 'Settings' }} />
    </Tabs>
  )
}
