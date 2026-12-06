import '../global.css'

import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import '@/features/liq/alarm'
import * as Notifications from 'expo-notifications'
import { useRouter } from 'expo-router'
import { useEffect } from 'react'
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
  const { backgroundColor, foregroundColor, isDark, mutedColor, tintColor } = useTheme()
  const router = useRouter()
  const last = Notifications.useLastNotificationResponse()
  const header = {
    headerShown: true,
    headerStyle: { backgroundColor },
    headerTintColor: tintColor,
    headerTitleStyle: { color: foregroundColor },
  }

  // Tapping an alarm opens the confirm sheet for that position.
  useEffect(() => {
    const pubkey = last?.notification.request.content.data?.pubkey
    if (typeof pubkey === 'string') router.navigate({ pathname: '/positions', params: { open: pubkey } })
  }, [last, router])

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor },
        tabBarActiveTintColor: tintColor,
        tabBarHideOnKeyboard: true,
        tabBarInactiveTintColor: mutedColor,
        tabBarStyle: {
          backgroundColor,
          borderTopColor: isDark ? '#1F2937' : '#E5E7EB',
        },
      }}
    >
      <Tabs.Screen
        name="(wallet)"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'wallet' : 'wallet-outline'} size={size} />
          ),
          title: 'Wallet',
        }}
      />
      <Tabs.Screen
        name="positions"
        options={{
          ...header,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'stats-chart' : 'stats-chart-outline'} size={size} />
          ),
          title: 'Positions',
        }}
      />
      <Tabs.Screen
        name="alarm"
        options={{
          ...header,
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'alarm' : 'alarm-outline'} size={size} />
          ),
          title: 'Alarm',
        }}
      />
      <Tabs.Screen
        name="tools"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'construct' : 'construct-outline'} size={size} />
          ),
          title: 'Tools',
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons color={color as string} name={focused ? 'settings' : 'settings-outline'} size={size} />
          ),
          title: 'Settings',
        }}
      />
    </Tabs>
  )
}
