import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { AppIdentity } from '@wallet-ui/react-native-kit'
import { MobileWalletProvider } from '@wallet-ui/react-native-kit'
import { HeroUINativeProvider } from 'heroui-native/provider'
import { View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import type { PropsWithChildren, ReactNode } from 'react'

import { ClusterProvider, useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { createClusterProps } from '@/features/cluster/data-access/create-cluster-props'
import { C } from "@/features/ui/kit"
import { ShellUiThemeStatusBar } from '@/features/shell/ui/shell-ui-theme-status-bar'

// One identity for connect, sign-in and transactions. The icon is served at <uri>/icon.png.
const identity: AppIdentity = { icon: 'icon.png', name: 'Liq Alarm', uri: 'https://liq-alarm-api.vercel.app' }
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 700 } } })
const clusterConfig = createClusterProps()

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Hero>
          <QueryClientProvider client={queryClient}>
            <ClusterProvider store={clusterConfig.store}>
              <AppWalletProviders>{children}</AppWalletProviders>
            </ClusterProvider>
          </QueryClientProvider>
        </Hero>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

/** Toasts sit above the tab bar: its height is 64 + the bottom safe area (see _layout.tsx), plus a 16 gap. */
function Hero({ children }: PropsWithChildren) {
  const { bottom } = useSafeAreaInsets()
  return (
    <HeroUINativeProvider config={{ devInfo: { stylingPrinciples: false }, toast: { insets: { bottom: 64 + bottom + 16, left: 16, right: 16, top: 12 }, maxToasts: 1 } }}>
      {children}
    </HeroUINativeProvider>
  )
}

function AppWalletProviders({ children }: PropsWithChildren) {
  const { cluster } = useAppCluster()

  return (
    <MobileWalletProvider cluster={cluster} identity={identity}>
      <View style={{ backgroundColor: C.bg, flex: 1 }}>
        {children}
        <ShellUiThemeStatusBar />
      </View>
    </MobileWalletProvider>
  )
}
