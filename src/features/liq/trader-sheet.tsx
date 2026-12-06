import Ionicons from '@expo/vector-icons/Ionicons'
import { isAddress } from '@solana/kit'
import * as Clipboard from 'expo-clipboard'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Btn, C } from '@/features/ui/kit'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { DEMO } from './liq-watch-card'
import { $selected, $watched, useSelected, useWatched } from './store'

/** Pick what to look at without leaving Positions: connected wallet, live traders, saved or pasted addresses. */
export function TraderSheet({ onClose, visible }: { onClose: () => void; visible: boolean }) {
  const { account } = useMobileWallet()
  const selected = useSelected()
  const watched = useWatched()
  const insets = useSafeAreaInsets()
  const [text, setText] = useState('')
  const [focus, setFocus] = useState(false)
  const value = text.trim()
  const valid = isAddress(value)
  const pick = (a: string | null) => {
    $selected.set(a)
    setText('')
    onClose()
  }
  const saved = watched.filter((a) => !DEMO.some(([, d]) => d === a))
  const rows: { address: string | null; icon: 'wallet-outline' | 'eye-outline'; label: string; sub: string }[] = [
    ...(account ? [{ address: null, icon: 'wallet-outline' as const, label: 'My wallet', sub: ellipsify(account.address) }] : []),
    ...DEMO.map(([n, a]) => ({ address: a, icon: 'eye-outline' as const, label: n, sub: ellipsify(a) })),
    ...saved.map((a) => ({ address: a, icon: 'eye-outline' as const, label: 'Saved address', sub: ellipsify(a) })),
  ]
  return (
    <Modal animationType="slide" navigationBarTranslucent onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ backgroundColor: '#000A', flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close sheet" onPress={onClose} style={{ flex: 1 }} />
        <View style={{ backgroundColor: C.card, borderColor: C.border, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, gap: 12, padding: 20, paddingBottom: insets.bottom + 20 }}>
          <View style={{ alignSelf: 'center', backgroundColor: '#4A5878', borderRadius: 3, height: 5, width: 44 }} />
          <Text style={{ color: C.text, fontSize: 22, fontWeight: '800' }}>Choose an address</Text>
          {rows.map((r) => {
            const on = (selected ?? null) === r.address || (r.address === null && !selected)
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                key={r.address ?? 'me'}
                onPress={() => pick(r.address)}
                style={({ pressed }) => ({ alignItems: 'center', backgroundColor: C.bg, borderColor: on ? C.accent : C.border, borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, minHeight: 56, opacity: pressed ? 0.85 : 1, paddingHorizontal: 14, transform: [{ scale: pressed ? 0.98 : 1 }] })}
              >
                <Ionicons color={C.accent} name={r.icon} size={20} />
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.text, fontSize: 16, fontWeight: '700' }}>{r.label}</Text>
                  <Text style={{ color: C.muted, fontSize: 13 }}>{r.sub}</Text>
                </View>
                {on ? <Ionicons color={C.accent} name="checkmark-circle" size={22} /> : null}
              </Pressable>
            )
          })}
          <View style={{ alignItems: 'center', backgroundColor: C.bg, borderColor: value && !valid ? C.red : focus ? C.accent : 'transparent', borderRadius: 14, borderWidth: 2, flexDirection: 'row', minHeight: 52, paddingLeft: 12 }}>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              onBlur={() => setFocus(false)}
              onChangeText={setText}
              onFocus={() => setFocus(true)}
              placeholder="Paste a Solana address"
              placeholderTextColor={C.muted}
              selectionColor={C.accent}
              style={{ color: C.text, flex: 1, fontSize: 15, paddingVertical: 12 }}
              value={text}
            />
            <Pressable accessibilityLabel="Paste from clipboard" accessibilityRole="button" onPress={async () => setText(await Clipboard.getStringAsync())} style={{ alignItems: 'center', height: 48, justifyContent: 'center', width: 48 }}>
              <Ionicons color={C.accent} name="clipboard-outline" size={22} />
            </Pressable>
          </View>
          <Btn
            disabled={!valid}
            icon="eye-outline"
            onPress={() => {
              if (!watched.includes(value)) $watched.set([...watched, value])
              pick(value)
            }}
          >
            Watch this address
          </Btn>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
