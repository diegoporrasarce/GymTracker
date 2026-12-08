import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, Text } from 'react-native-paper';

import { useAppTheme } from '@/theme';

/** Superficie blanca con esquinas superiores de 28 px y handle de arrastre (1-inicio.jpeg). */
export function Sheet({
  children,
  style,
  handle = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  handle?: boolean;
}) {
  const theme = useAppTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: theme.colors.app.sheet }, style]}>
      {handle && <View style={[styles.handle, { backgroundColor: theme.colors.app.handle }]} />}
      {children}
    </View>
  );
}

/** Círculo grande de color con la etiqueta de la rutina (Lun, Mar…). */
export function RoutineCircle({ label, color, size = 64 }: { label: string; color: string; size?: number }) {
  const fontSize = label.length > 3 ? size * 0.26 : size * 0.34;
  return (
    <View style={[styles.center, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={{ color: '#FFFFFF', fontSize, fontWeight: '700' }} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </View>
  );
}

/** Handle ⋮⋮ para reordenar. */
export function DragHandle({ onPressIn, disabled }: { onPressIn?: () => void; disabled?: boolean }) {
  const theme = useAppTheme();
  return (
    <Pressable
      onPressIn={onPressIn}
      disabled={disabled}
      hitSlop={12}
      style={styles.dragHandle}
      accessibilityLabel="Arrastrar para reordenar"
    >
      <Icon source="drag" size={28} color={theme.colors.app.dragHandle} />
    </Pressable>
  );
}

/** Botón circular gris (− / + de la sesión, chips de etiqueta…). */
export function RoundButton({
  icon,
  label,
  onPress,
  onLongPress,
  size = 56,
  selected = false,
  background,
  color,
  accessibilityLabel,
  style,
}: {
  icon?: string;
  label?: string;
  onPress?: () => void;
  onLongPress?: () => void;
  size?: number;
  selected?: boolean;
  background?: string;
  color?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useAppTheme();
  const bg = background ?? (selected ? theme.colors.primary : theme.colors.app.circle);
  const fg = color ?? (selected ? theme.colors.onPrimary : theme.colors.onSurface);
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.center,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, opacity: pressed ? 0.75 : 1 },
        style,
      ]}
    >
      {icon ? (
        <Icon source={icon} size={size * 0.43} color={fg} />
      ) : (
        <Text style={{ color: fg, fontSize: size * 0.33, fontWeight: '500' }} numberOfLines={1}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function EmptyState({ icon, title, subtitle }: { icon: string; title: string; subtitle?: string }) {
  const theme = useAppTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: theme.colors.app.tonal }]}>
        <Icon source={icon} size={44} color={theme.colors.app.onTonal} />
      </View>
      <Text variant="titleLarge" style={{ textAlign: 'center', marginTop: 20 }}>
        {title}
      </Text>
      {subtitle ? (
        <Text variant="bodyLarge" style={{ textAlign: 'center', marginTop: 8, color: theme.colors.app.muted }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export function SectionTitle({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const theme = useAppTheme();
  return (
    <View style={[{ paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 }, style]}>
      <Text variant="titleMedium" style={{ color: theme.colors.onSurfaceVariant, fontSize: 17 }}>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 6, marginBottom: 6 },
  center: { alignItems: 'center', justifyContent: 'center' },
  dragHandle: { paddingHorizontal: 6, paddingVertical: 12 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, minHeight: 360 },
  emptyIcon: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
});
