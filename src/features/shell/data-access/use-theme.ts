import * as SystemUI from 'expo-system-ui'
import { useEffect } from 'react'
import { Uniwind } from 'uniwind'

import { C } from '@/features/ui/kit'

// One dark theme (no light mode). Uniwind is pinned to dark so HeroUI parts (toasts) match.
Uniwind.setTheme('dark')

export function useTheme() {
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg).catch(() => undefined)
  }, [])
  return { backgroundColor: C.bg, mutedColor: C.muted, tintColor: C.accent }
}
