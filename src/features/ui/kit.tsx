import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useEffect, useState, type ComponentProps, type PropsWithChildren, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Rect } from 'react-native-svg'

import { useArmed } from '@/features/liq/store'

// One dark theme. One accent. Red / amber / green are used for risk only.
export const C = {
  accent: '#5B8CFF',
  amber: '#F59E0B',
  bg: '#0A0E14',
  border: '#1F2937',
  card: '#111823',
  cardHi: '#172131',
  green: '#22C55E',
  muted: '#8A96A8',
  red: '#EF4444',
  text: '#F2F5F9',
}
export const RISK = {
  high: { color: C.red, label: 'AT RISK' },
  low: { color: C.green, label: 'SAFE' },
  mid: { color: C.amber, label: 'WATCH' },
  none: { color: C.muted, label: '' },
} as const
type IconName = ComponentProps<typeof Ionicons>['name']

export const T = {
  body: { color: C.text, fontSize: 15, lineHeight: 21 },
  h1: { color: C.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  h2: { color: C.text, fontSize: 18, fontWeight: '700' },
  label: { color: C.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  small: { color: C.muted, fontSize: 13, lineHeight: 18 },
} as const

/** Scrolling page with the app header (name, bell) built in. An opaque scrim keeps scrolled content out of the status bar. */
export function Screen({ bell = true, children, onRefresh, sub, title }: PropsWithChildren<{ bell?: boolean; onRefresh?: () => Promise<unknown>; sub?: ReactNode; title?: string }>) {
  const insets = useSafeAreaInsets()
  const [refreshing, setRefreshing] = useState(false)
  return (
    <View style={{ backgroundColor: C.bg, flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ gap: 16, paddingBottom: 32, paddingHorizontal: 20, paddingTop: insets.top + 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              colors={[C.accent]}
              onRefresh={async () => {
                setRefreshing(true)
                await onRefresh().catch(() => {})
                setRefreshing(false)
              }}
              progressBackgroundColor={C.cardHi}
              progressViewOffset={insets.top}
              refreshing={refreshing}
              tintColor={C.accent}
            />
          ) : undefined
        }
        style={{ flex: 1 }}
      >
        <Header bell={bell} title={title} />
        {sub}
        <Animated.View entering={FadeIn.duration(200)} style={{ gap: 16 }}>
          {children}
        </Animated.View>
      </ScrollView>
      <View pointerEvents="none" style={{ backgroundColor: C.bg, height: insets.top, left: 0, position: 'absolute', right: 0, top: 0 }} />
    </View>
  )
}

function Logo() {
  return (
    <Svg height={30} viewBox="0 0 30 30" width={30}>
      <Rect fill={C.cardHi} height={30} rx={9} width={30} />
      <Path d="M15 6.5c-3 0-5 2.2-5 5v3.2L8.5 18h13L20 14.7v-3.2c0-2.8-2-5-5-5Z" fill={C.red} />
      <Circle cx={15} cy={21} fill={C.red} r={1.8} />
    </Svg>
  )
}

function Header({ bell, title }: { bell: boolean; title?: string }) {
  const router = useRouter()
  const armed = useArmed()
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', minHeight: 44 }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10 }}>
        <Logo />
        <Text accessibilityRole="header" style={{ color: C.text, fontSize: 20, fontWeight: '800' }}>
          {title ?? 'Liq Alarm'}
        </Text>
      </View>
      {bell ? (
      <Pressable
        accessibilityLabel="Open alarm settings"
        accessibilityRole="button"
        hitSlop={4}
        onPress={() => router.navigate('/alarm')}
        style={{ alignItems: 'center', height: 44, justifyContent: 'center', width: 44 }}
      >
        <Ionicons color={C.text} name="notifications-outline" size={24} />
        {armed ? <View style={{ backgroundColor: C.green, borderColor: C.bg, borderRadius: 6, borderWidth: 2, height: 12, position: 'absolute', right: 9, top: 9, width: 12 }} /> : null}
      </Pressable>
      ) : null}
    </View>
  )
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[{ backgroundColor: C.card, borderColor: C.border, borderRadius: 20, borderWidth: 1, gap: 16, padding: 20 }, style]}>
      {children}
    </View>
  )
}

export const Label = ({ children }: PropsWithChildren) => <Text style={T.label}>{children}</Text>

type BtnKind = 'primary' | 'secondary' | 'danger' | 'dangerOutline' | 'ghost'
export function Btn({
  busy,
  children,
  compact,
  disabled,
  icon,
  kind = 'primary',
  onPress,
  style,
}: PropsWithChildren<{
  busy?: boolean
  compact?: boolean
  disabled?: boolean
  icon?: IconName
  kind?: BtnKind
  onPress: () => void
  style?: StyleProp<ViewStyle>
}>) {
  const bg = { danger: C.red, dangerOutline: 'transparent', ghost: 'transparent', primary: disabled ? C.cardHi : C.accent, secondary: C.cardHi }[kind]
  const fg = kind === 'ghost' ? C.muted : kind === 'dangerOutline' ? C.red : disabled && kind === 'primary' ? C.muted : C.text
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        {
          alignItems: 'center',
          backgroundColor: bg,
          borderColor: kind === 'secondary' ? C.border : kind === 'dangerOutline' ? C.red : 'transparent',
          borderRadius: 14,
          borderWidth: 1,
          flexDirection: 'row',
          gap: 8,
          justifyContent: 'center',
          minHeight: compact ? 46 : 52,
          opacity: disabled ? (kind === 'primary' ? 1 : 0.4) : pressed ? 0.85 : 1,
          paddingHorizontal: 18,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Ionicons color={fg} name={icon} size={20} /> : null}
      <Text style={{ color: fg, fontSize: 16, fontWeight: '700' }}>{children}</Text>
    </Pressable>
  )
}

export function Pill({
  active,
  children,
  icon,
  onPress,
}: PropsWithChildren<{ active?: boolean; icon?: IconName; onPress: () => void }>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        backgroundColor: active ? C.accent : C.cardHi,
        borderColor: active ? C.accent : C.border,
        borderRadius: 22,
        borderWidth: 1,
        flexDirection: 'row',
        gap: 8,
        minHeight: 44,
        opacity: pressed ? 0.85 : 1,
        paddingHorizontal: 16,
      })}
    >
      {icon ? <Ionicons color={active ? C.text : C.accent} name={icon} size={18} /> : null}
      <Text style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>{children}</Text>
    </Pressable>
  )
}

export function Badge({ children, color, icon }: PropsWithChildren<{ color: string; icon?: IconName }>) {
  return (
    <View style={{ alignItems: 'center', alignSelf: 'flex-start', backgroundColor: color + '24', borderRadius: 8, flexDirection: 'row', gap: 5, paddingHorizontal: 9, paddingVertical: 4 }}>
      {icon ? <Ionicons color={color} name={icon} size={13} /> : null}
      <Text style={{ color, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 }}>{children}</Text>
    </View>
  )
}

export function Segmented({ onChange, options, value }: { onChange: (v: number) => void; options: number[]; value: number }) {
  return (
    <View style={{ backgroundColor: C.bg, borderColor: C.border, borderRadius: 14, borderWidth: 1, flexDirection: 'row', padding: 4 }}>
      {options.map((o) => {
        const on = o === value
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            key={o}
            onPress={() => onChange(o)}
            style={{ alignItems: 'center', backgroundColor: on ? C.accent : 'transparent', borderRadius: 10, flex: 1, justifyContent: 'center', minHeight: 44 }}
          >
            <Text style={{ color: on ? C.text : C.muted, fontSize: 15, fontWeight: '700' }}>{`${o}%`}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function Banner({ children, color, icon }: { children: ReactNode; color: string; icon: IconName }) {
  return (
    <View style={{ alignItems: 'flex-start', backgroundColor: color + '1F', borderColor: color + '55', borderRadius: 14, borderWidth: 1, flexDirection: 'row', gap: 10, padding: 12 }}>
      <Ionicons color={color} name={icon} size={20} style={{ marginTop: 1 }} />
      <Text style={{ color: C.text, flex: 1, fontSize: 14, lineHeight: 20 }}>{children}</Text>
    </View>
  )
}

export function Collapsible({ children, flat, title }: PropsWithChildren<{ flat?: boolean; title: string }>) {
  const [open, setOpen] = useState(false)
  return (
    <Animated.View layout={LinearTransition.duration(200)}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{ alignItems: 'center', borderColor: C.border, borderTopWidth: flat ? 0 : 1, flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, paddingTop: flat ? 0 : 2 }}
      >
        <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        <Ionicons color={C.muted} name={open ? 'chevron-up' : 'chevron-down'} size={20} />
      </Pressable>
      {open ? (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOut.duration(120)} style={{ gap: 14, paddingTop: 8 }}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

export function Stat({ color, compact, label, value }: { color?: string; compact?: boolean; label: string; value: string }) {
  return (
    <View style={{ backgroundColor: C.bg, borderColor: C.border, borderRadius: 14, borderWidth: 1, flexBasis: compact ? 0 : '47%', flexGrow: 1, gap: 2, padding: compact ? 10 : 12 }}>
      <Text style={T.label}>{label}</Text>
      <Text adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1} style={{ color: color ?? C.text, fontSize: compact ? 16 : 18, fontWeight: '700' }}>
        {value}
      </Text>
    </View>
  )
}

export function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={[T.small, { fontSize: 14, lineHeight: 20 }]}>{k}</Text>
      <Text style={{ color: C.text, fontSize: 14, fontWeight: '600', lineHeight: 20 }}>{v}</Text>
    </View>
  )
}

export function Skeleton({ h, r = 12, w = '100%' }: { h: number; r?: number; w?: number | `${number}%` }) {
  const o = useSharedValue(0.35)
  useEffect(() => {
    o.value = withRepeat(withTiming(0.8, { duration: 800 }), -1, true)
  }, [o])
  const st = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ backgroundColor: C.cardHi, borderRadius: r, height: h, width: w }, st]} />
}

/** Placeholder with the same shape as a position card, so nothing jumps when data arrives. */
export function PositionSkeleton() {
  return (
    <Card style={{ gap: 14, padding: 18 }}>
      <Skeleton h={26} w="45%" />
      <Skeleton h={52} w="55%" />
      <Skeleton h={18} />
      <Skeleton h={128} />
      <Skeleton h={58} />
    </Card>
  )
}

export function EmptyState({ children, icon, text, title }: PropsWithChildren<{ icon: IconName; text: string; title: string }>) {
  return (
    <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 32 }}>
      <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 40, height: 80, justifyContent: 'center', width: 80 }}>
        <Ionicons color={C.accent} name={icon} size={38} />
      </View>
      <Text style={{ color: C.text, fontSize: 20, fontWeight: '800', textAlign: 'center' }}>{title}</Text>
      <Text style={{ color: C.muted, fontSize: 15, lineHeight: 21, textAlign: 'center' }}>{text}</Text>
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 8 }}>{children}</View>
    </Card>
  )
}

/** "Updated 12s ago", ticks every second. */
export function UpdatedAgo({ at }: { at: number }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const i = setInterval(() => tick((n) => n + 1), 1000)
    return () => clearInterval(i)
  }, [])
  const s = Math.max(0, Math.round((Date.now() - at) / 1000))
  return <Text style={T.small}>{at ? `Updated ${s < 90 ? `${s}s` : `${Math.round(s / 60)} min`} ago` : ''}</Text>
}
