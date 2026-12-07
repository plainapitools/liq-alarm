import Ionicons from '@expo/vector-icons/Ionicons'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useRef, useState, type ComponentProps, type PropsWithChildren, type ReactNode } from 'react'
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, Vibration, View, type ScrollViewInstance, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useOnline, useRetry } from '@/features/liq/live'
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg'

// One dark theme. One accent. Red / amber / green are used for risk only.
export const C = {
  accent: '#5B8CFF',
  amber: '#F59E0B',
  bg: '#0A0E14',
  border: 'transparent', // no outlines: depth comes from tone (see DESIGN_SPEC.md)
  card: '#111823',
  crowd: '#FFB05C',
  cardHi: '#172131',
  green: '#22C55E',
  muted: '#A9B4C5',
  red: '#EF4444',
  text: '#F2F5F9',
}
type IconName = ComponentProps<typeof Ionicons>['name']

export const NUM = { fontVariant: ['tabular-nums'] } as const

export const T = {
  body: { color: C.text, fontSize: 15, lineHeight: 21 },
  h1: { color: C.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  h2: { color: C.text, fontSize: 18, fontWeight: '700' },
  label: { color: C.muted, fontSize: 12, fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase' },
  small: { color: C.muted, fontSize: 13, lineHeight: 18 },
} as const

/** Page with a fixed header (logo, title, optional `sub` row) over a 16px fade, and a scrolling body.
 * `footer` sits at the bottom of short pages. `toast` is the one feedback channel, shown under the header.
 * `keyboardEnd` scrolls to the bottom when the keyboard opens, so a field near the end stays visible. */
export function Screen({ children, footer, keyboardEnd, onRefresh, resetKey, sub, title, toast }: PropsWithChildren<{ footer?: ReactNode; keyboardEnd?: boolean; onRefresh?: () => Promise<unknown>; resetKey?: string | null; sub?: ReactNode; title?: string; toast?: { ok: boolean; text: string } | null }>) {
  const insets = useSafeAreaInsets()
  const online = useOnline()
  const retry = useRetry()
  const scroll = useRef<ScrollViewInstance>(null)
  const top = useCallback(() => scroll.current?.scrollTo({ animated: false, y: 0 }), [])
  // Always start at the top: when the tab gets focus and when the address changes (a shorter page would otherwise show blank).
  useFocusEffect(top)
  useEffect(top, [resetKey, top])
  useEffect(() => {
    if (!keyboardEnd) return
    const s = Keyboard.addListener('keyboardDidShow', () => setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60))
    return () => s.remove()
  }, [keyboardEnd])
  // The offline banner grows in and out (height + fade), so the page slides instead of jumping. The -12 margin cancels the header gap while it is hidden.
  const bn = useSharedValue(online ? 0 : 1)
  useEffect(() => {
    bn.value = withTiming(online ? 0 : 1, { duration: 260, easing: Easing.out(Easing.cubic) })
  }, [online, bn])
  // The top fade only shows once content has scrolled under the header, so nothing is dimmed at rest.
  const sy = useSharedValue(0)
  const scrimSt = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, sy.value / 16)) }))
  const bannerSt = useAnimatedStyle(() => ({ height: 44 * bn.value, marginTop: -12 * (1 - bn.value), opacity: bn.value }))
  const [refreshing, setRefreshing] = useState(false)
  const [kb, setKb] = useState(false)
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setKb(true))
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(false))
    return () => (a.remove(), b.remove())
  }, [])
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ backgroundColor: C.bg, flex: 1 }}>
      <View style={{ backgroundColor: C.bg, gap: 12, paddingBottom: 8, paddingHorizontal: 20, paddingTop: insets.top + 12, zIndex: 2 }}>
        <Header title={title} />
        {sub}
        <Animated.View pointerEvents={online ? 'none' : 'auto'} style={[{ overflow: 'hidden' }, bannerSt]}>
          <View style={{ alignItems: 'center', backgroundColor: '#2A2210', borderRadius: 14, flexDirection: 'row', gap: 10, height: 44, paddingLeft: 12, paddingRight: 4 }}>
            <Ionicons color={C.amber} name="cloud-offline-outline" size={20} />
            <Text style={{ color: C.text, flex: 1, fontSize: 14, fontWeight: '600' }}>Offline. Showing last saved data.</Text>
            <Btn compact kind="ghost" onPress={retry} style={{ minHeight: 44, paddingHorizontal: 14 }}>
              Retry
            </Btn>
          </View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ bottom: -40, height: 40, left: 0, position: 'absolute', right: 0 }, scrimSt]}><Svg height="100%" preserveAspectRatio="none" viewBox="0 0 100 40" width="100%">
          <Defs>
            <LinearGradient id="scrim" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor={C.bg} stopOpacity={1} />
              <Stop offset="0.25" stopColor={C.bg} stopOpacity={0.88} />
              <Stop offset="0.55" stopColor={C.bg} stopOpacity={0.45} />
              <Stop offset="0.8" stopColor={C.bg} stopOpacity={0.14} />
              <Stop offset="1" stopColor={C.bg} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect fill="url(#scrim)" height={40} width={100} />
        </Svg></Animated.View>
      </View>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ flexGrow: 1, gap: 16, paddingBottom: 24, paddingHorizontal: 20, paddingTop: 8 }}
        keyboardShouldPersistTaps="handled"
        onScroll={(e) => { sy.value = e.nativeEvent.contentOffset.y }}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              colors={['transparent']}
              onRefresh={async () => {
                setRefreshing(true)
                await onRefresh().catch(() => {})
                setRefreshing(false)
              }}
              progressBackgroundColor="transparent"
              progressViewOffset={-120}
              refreshing={refreshing}
              tintColor="transparent"
            />
          ) : undefined
        }
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        style={{ flex: 1 }}
      >
        {refreshing ? (
          <Animated.View entering={FadeIn.duration(150)} style={{ alignItems: 'center', flexDirection: 'row', gap: 10, height: 48, justifyContent: 'center' }}>
            <ActivityIndicator color={C.accent} />
            <Text style={{ color: C.muted, fontSize: 14, fontWeight: '600' }}>Refreshing</Text>
          </Animated.View>
        ) : null}
        <Animated.View entering={FadeIn.duration(200)} style={{ flexGrow: 1, gap: 16 }}>
          {children}
        </Animated.View>
        {kb ? null : footer}
      </ScrollView>
      <View pointerEvents="none" style={{ bottom: 0, height: 28, left: 0, position: 'absolute', right: 0 }}>
        <Svg height="100%" preserveAspectRatio="none" viewBox="0 0 100 28" width="100%">
          <Defs>
            <LinearGradient id="scrimB" x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor={C.bg} stopOpacity={0} />
              <Stop offset="1" stopColor={C.bg} stopOpacity={0.9} />
            </LinearGradient>
          </Defs>
          <Rect fill="url(#scrimB)" height={28} width={100} />
        </Svg>
      </View>
      {toast ? (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOut.duration(200)} pointerEvents="none" style={{ bottom: 20, left: 0, paddingHorizontal: 20, position: 'absolute', right: 0 }}>
          <View style={{ alignItems: 'center', backgroundColor: '#22304A', borderColor: '#34466A', borderRadius: 16, borderWidth: 1, elevation: 12, shadowColor: '#000', flexDirection: 'row', gap: 10, minHeight: 52, paddingHorizontal: 16, paddingVertical: 12 }}>
            <Ionicons color={toast.ok ? C.green : C.amber} name={toast.ok ? 'checkmark-circle' : 'alert-circle'} size={22} />
            <Text style={{ color: C.text, flex: 1, fontSize: 15, fontWeight: '600' }}>{toast.text}</Text>
          </View>
        </Animated.View>
      ) : null}
    </KeyboardAvoidingView>
  )
}

/** App mark: bell on a dark tile with a falling price line. Vector, so it stays crisp. */
export function Logo({ size = 34 }: { size?: number }) {
  return (
    <Svg height={size} viewBox="0 0 34 34" width={size}>
      <Defs>
        <LinearGradient id="logo" x1="0" x2="1" y1="0" y2="1">
          <Stop offset="0" stopColor="#1B2638" />
          <Stop offset="1" stopColor="#10161F" />
        </LinearGradient>
      </Defs>
      <Rect fill="url(#logo)" height={34} rx={10} width={34} />
      <Path d="M17 6.5c-3.6 0-6 2.6-6 6v3.6L9.4 19.6h15.2L23 16.1v-3.6c0-3.4-2.4-6-6-6Z" fill={C.red} />
      <Circle cx={17} cy={23} fill={C.red} r={2.1} />
      <Path d="M8 27.5h18" opacity={0.5} stroke={C.muted} strokeDasharray="2 2.5" strokeLinecap="round" strokeWidth={1.4} />
    </Svg>
  )
}

function Header({ title }: { title?: string }) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10, minHeight: 44 }}>
      {title ? null : <Logo />}
      <Text accessibilityRole="header" style={title ? { color: C.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 } : { color: C.text, fontSize: 20, fontWeight: '800' }}>
        {title ?? 'Liq Alarm'}
      </Text>
    </View>
  )
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <View style={[{ backgroundColor: C.card, borderRadius: 20, gap: 16, padding: 20 }, style]}>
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
  const bg = { danger: C.red, dangerOutline: 'transparent', ghost: 'transparent', primary: disabled ? '#2A3347' : C.accent, secondary: C.cardHi }[kind]
  const fg = kind === 'ghost' ? C.muted : kind === 'dangerOutline' ? C.red : disabled && kind === 'primary' ? '#B4BECE' : C.text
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
          overflow: 'hidden',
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
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      {icon ? <Ionicons color={active ? C.text : C.accent} name={icon} size={18} /> : null}
      <Text style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>{children}</Text>
    </Pressable>
  )
}

function Pulse({ children }: PropsWithChildren) {
  const o = useSharedValue(1)
  useEffect(() => {
    o.value = withRepeat(withTiming(0.45, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true)
  }, [o])
  const st = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={st}>{children}</Animated.View>
}

export function Badge({ children, color, icon, pulse }: PropsWithChildren<{ color: string; icon?: IconName; pulse?: boolean }>) {
  const b = (
    <View style={{ alignItems: 'center', alignSelf: 'flex-start', backgroundColor: color + '24', borderRadius: 8, flexDirection: 'row', gap: 5, paddingHorizontal: 9, paddingVertical: 4 }}>
      {icon ? <Ionicons color={color} name={icon} size={13} /> : null}
      <Text style={{ color, fontSize: 12, fontWeight: '800', letterSpacing: 0.6 }}>{children}</Text>
    </View>
  )
  return pulse ? <Pulse>{b}</Pulse> : b
}

/** Number that counts up from its last value (0 on first show). */
export function CountUp({ decimals = 1, style, suffix = '%', to }: { decimals?: number; style?: StyleProp<TextStyle>; suffix?: string; to: number }) {
  const [v, setV] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    const a = from.current
    const t0 = Date.now()
    let id = 0
    const step = () => {
      const k = Math.min(1, (Date.now() - t0) / 800)
      const n = a + (to - a) * (1 - Math.pow(1 - k, 3))
      from.current = n
      setV(n)
      if (k < 1) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
  }, [to])
  return <Text style={[NUM, style]}>{`${v.toFixed(decimals)}${suffix}`}</Text>
}

export function Segmented({ compact, onChange, options, value }: { compact?: boolean; onChange: (v: number) => void; options: number[]; value: number }) {
  const [w, setW] = useState(0)
  const idx = Math.max(0, options.indexOf(value))
  const x = useSharedValue(idx)
  useEffect(() => {
    x.value = withTiming(idx, { duration: 200, easing: Easing.out(Easing.cubic) })
  }, [idx, x])
  const seg = Math.max((w - 8) / options.length, 0)
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * seg }] }))
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ backgroundColor: C.bg, borderRadius: 14, flexDirection: 'row', padding: 4 }}>
      <Animated.View style={[{ backgroundColor: C.accent, borderRadius: 10, bottom: 4, left: 4, position: 'absolute', top: 4, width: seg }, st]} />
      {options.map((o) => {
        const on = o === value
        return (
          <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} key={o} onPress={() => { if (o !== value) Vibration.vibrate(8); onChange(o) }} style={{ alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: compact ? 36 : 44 }}>
            <Text style={{ color: on ? C.text : C.muted, fontSize: compact ? 14 : 15, fontWeight: '700' }}>{`${o}%`}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Our own switch: animated knob, 56x32 track, 48 high hit area, with an ON / OFF word so the state never relies on colour alone. */
export function Toggle({ disabled, nudge, on, onPress }: { disabled?: boolean; nudge?: number; on: boolean; onPress: () => void }) {
  const p = useSharedValue(on ? 1 : 0)
  const sh = useSharedValue(0)
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 200, easing: Easing.out(Easing.cubic) })
  }, [on, p])
  useEffect(() => {
    if (nudge) sh.value = withSequence(withTiming(-7, { duration: 60 }), withTiming(7, { duration: 90 }), withTiming(-5, { duration: 80 }), withTiming(0, { duration: 70 }))
  }, [nudge, sh])
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * 24 }], backgroundColor: p.value > 0.5 ? '#fff' : '#C9D2E0' }))
  const track = useAnimatedStyle(() => ({ backgroundColor: p.value > 0.5 ? C.green : '#3A4766', transform: [{ translateX: sh.value }] }))
  return (
    <Pressable accessibilityLabel="Alarm on or off" accessibilityRole="switch" accessibilityState={{ checked: on, disabled }} disabled={disabled} hitSlop={8} onPress={onPress} style={{ alignItems: 'center', flexDirection: 'row', gap: 10, minHeight: 48, opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ color: on ? C.green : C.muted, fontSize: 13, fontWeight: '800', letterSpacing: 0.8, width: 28 }}>{on ? 'ON' : 'OFF'}</Text>
      <Animated.View style={[{ borderRadius: 16, height: 32, width: 56 }, track]}>
        <Animated.View style={[{ borderRadius: 13, height: 26, left: 3, position: 'absolute', top: 3, width: 26 }, knob]} />
      </Animated.View>
    </Pressable>
  )
}

export function Banner({ children, color, icon }: { children: ReactNode; color: string; icon: IconName }) {
  return (
    <View style={{ alignItems: 'flex-start', backgroundColor: color + '1F', borderRadius: 14, flexDirection: 'row', gap: 10, padding: 12 }}>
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
        style={({ pressed }) => ({ alignItems: 'center', backgroundColor: pressed ? C.cardHi : 'transparent', borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -8, minHeight: 44, paddingHorizontal: 8, paddingTop: flat ? 0 : 2 })}
      >
        <Text style={{ color: C.text, fontSize: 15, fontWeight: '700' }}>{title}</Text>
        <Chevron open={open} />
      </Pressable>
      {open ? (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOut.duration(120)} style={{ gap: 10, paddingTop: 4 }}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  )
}

export function Stat({ color, compact, count, label, value }: { color?: string; compact?: boolean; count?: number; label: string; value: string }) {
  return (
    <View style={{ backgroundColor: C.cardHi, borderRadius: 14, flexBasis: compact ? 0 : '47%', flexGrow: 1, gap: 2, minWidth: 0, padding: compact ? 10 : 12 }}>
      <Text style={T.label}>{label}</Text>
      {count != null ? (
        <CountUp style={{ color: color ?? C.text, fontSize: compact ? 16 : 18, fontWeight: '700' }} to={count} />
      ) : (
        <Text adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1} style={{ ...NUM, color: color ?? C.text, fontSize: compact ? 16 : 18, fontWeight: '700' }}>
          {value}
        </Text>
      )}
    </View>
  )
}

export function Row({ icon, k, v }: { icon?: IconName; k: string; v: string }) {
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 10, minHeight: 36 }}>
      {icon ? (
        <View style={{ alignItems: 'center', backgroundColor: C.cardHi, borderRadius: 10, height: 32, justifyContent: 'center', width: 32 }}>
          <Ionicons color={C.accent} name={icon} size={18} />
        </View>
      ) : null}
      <Text style={[T.small, { flex: 1, fontSize: 14, lineHeight: 20 }]}>{k}</Text>
      <Text style={{ ...NUM, color: C.text, fontSize: 14, fontWeight: '600', lineHeight: 20 }}>{v}</Text>
    </View>
  )
}

/** Grey block with a light band sweeping across it. */
export function Skeleton({ h, r = 12, w = '100%' }: { h: number; r?: number; w?: number | `${number}%` }) {
  const [bw, setBw] = useState(0)
  const x = useSharedValue(0)
  useEffect(() => {
    x.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.ease) }), -1, false)
  }, [x])
  const st = useAnimatedStyle(() => ({ transform: [{ translateX: -140 + x.value * (bw + 140) }] }))
  return (
    <View onLayout={(e) => setBw(e.nativeEvent.layout.width)} style={{ backgroundColor: C.cardHi, borderRadius: r, height: h, overflow: 'hidden', width: w }}>
      <Animated.View style={[{ height: h, width: 140 }, st]}>
        <Svg height={h} width={140}>
          <Defs>
            <LinearGradient id="shim" x1="0" x2="1" y1="0" y2="0">
              <Stop offset="0" stopColor="#fff" stopOpacity={0} />
              <Stop offset="0.5" stopColor="#fff" stopOpacity={0.09} />
              <Stop offset="1" stopColor="#fff" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect fill="url(#shim)" height={h} width={140} />
        </Svg>
      </Animated.View>
    </View>
  )
}

/** Placeholder for the three summary tiles. */
export function SummarySkeleton() {
  return (
    <View style={{ flexDirection: 'row', gap: 8, height: 68 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ flex: 1 }}>
          <Skeleton h={68} r={14} />
        </View>
      ))}
    </View>
  )
}

/** Placeholder with the same shape as a collapsed position card, so nothing jumps when data arrives. */
export function PositionSkeleton() {
  return (
    <Card style={{ gap: 12, padding: 16 }}>
      <Skeleton h={26} w="50%" />
      <Skeleton h={44} w="45%" />
      <Skeleton h={30} />
      <Skeleton h={16} w="70%" />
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

/** Chevron that turns when its section opens. */
export function Chevron({ open }: { open: boolean }) {
  const r = useSharedValue(open ? 1 : 0)
  useEffect(() => {
    r.value = withTiming(open ? 1 : 0, { duration: 220 })
  }, [open, r])
  const st = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value * 180}deg` }] }))
  return (
    <Animated.View style={st}>
      <Ionicons color={C.muted} name="chevron-down" size={20} />
    </Animated.View>
  )
}

/** Pulsing green dot = live. */
export function LiveDot({ color = C.green }: { color?: string }) {
  const o = useSharedValue(1)
  useEffect(() => {
    o.value = withRepeat(withTiming(0.25, { duration: 1000, easing: Easing.inOut(Easing.ease) }), -1, true)
  }, [o])
  const st = useAnimatedStyle(() => ({ opacity: o.value }))
  return <Animated.View style={[{ backgroundColor: color, borderRadius: 4, height: 8, width: 8 }, st]} />
}

/** "Updated 12s ago", ticks every second. Amber and "Offline" when the last refresh failed. */
export function UpdatedAgo({ at, stale }: { at: number; busy?: boolean; stale?: boolean }) {
  // The clock lives in state so the label really re-renders each second (a bare Date.now() in render gets memoized).
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(i)
  }, [])
  const s = Math.max(0, Math.round((Math.max(now, at) - at) / 1000))
  const ago = s < 90 ? `${s}s` : `${Math.round(s / 60)} min`
  const color = stale ? C.amber : C.muted
  return (
    <View style={{ alignItems: 'center', flexDirection: 'row', gap: 6 }}>
      <LiveDot color={stale ? C.amber : C.green} />
      <Text style={[NUM, T.small, { color }]}>{at ? (stale ? `Last data ${ago} ago` : `Updated ${ago} ago`) : ''}</Text>
    </View>
  )
}

/** Soft risk-coloured glow at the top of the hero card. A colour change cross-fades instead of snapping. */
export function HeroTint({ color }: { color: string }) {
  const [from, setFrom] = useState(color)
  const prev = useRef(color)
  const t = useSharedValue(1)
  useEffect(() => {
    if (prev.current === color) return
    setFrom(prev.current)
    prev.current = color
    t.value = 0
    t.value = withTiming(1, { duration: 400 })
  }, [color, t])
  const inSt = useAnimatedStyle(() => ({ opacity: t.value }))
  const outSt = useAnimatedStyle(() => ({ opacity: 1 - t.value }))
  const layer = (c: string) => (
    <Svg height="100%" preserveAspectRatio="none" viewBox="0 0 100 100" width="100%">
      <Defs>
        <LinearGradient id={`tint${c.slice(1)}`} x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor={c} stopOpacity={0.24} />
          <Stop offset="0.6" stopColor={c} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect fill={`url(#tint${c.slice(1)})`} height="100" width="100" />
    </Svg>
  )
  const fill = { bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 } as const
  return (
    <View pointerEvents="none" style={{ ...fill, borderRadius: 20, overflow: 'hidden' }}>
      <Animated.View style={[fill, outSt]}>{layer(from)}</Animated.View>
      <Animated.View style={[fill, inSt]}>{layer(color)}</Animated.View>
    </View>
  )
}
