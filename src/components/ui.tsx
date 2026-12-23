import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { colors, fonts, radius, spacing, touch, type } from '../theme';

// Componentes reutilizáveis do Design System da AURA.
// Regras globais embutidas aqui: alvo de toque >= 44, texto nunca corta no
// meio da palavra, flex sempre com minWidth 0 e nada ultrapassa a tela.

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        {!!onBack && (
          <Pressable onPress={onBack} accessibilityLabel="Voltar" style={styles.iconButton} hitSlop={8}>
            <ChevronLeft size={24} color={colors.text} />
          </Pressable>
        )}
        <View style={styles.headerTitles}>
          <Text style={styles.headerTitle} numberOfLines={2}>{title}</Text>
          {!!subtitle && <Text style={styles.headerSub} numberOfLines={2}>{subtitle}</Text>}
        </View>
        {!!right && <View style={styles.headerRight}>{right}</View>}
      </View>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.primary, disabled && styles.disabled, pressed && styles.pressed, style]}
    >
      <Text style={styles.primaryText} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.secondary, disabled && styles.disabled, pressed && styles.pressed, style]}
    >
      <Text style={styles.secondaryText} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Avatar({ name, size = 40, online }: { name: string; size?: number; online?: boolean }) {
  return (
    <View style={{ width: size, height: size }}>
      <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
        <Text style={[styles.avatarText, { fontSize: Math.round(size * 0.4) }]}>
          {(name || 'A').trim().charAt(0).toUpperCase()}
        </Text>
      </View>
      {online !== undefined && (
        <View style={[styles.presence, { backgroundColor: online ? colors.success : colors.muted }]} />
      )}
    </View>
  );
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${pct}%` }]} />
      </View>
      {!!label && <Text style={styles.progressLabel}>{label}</Text>}
    </View>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {!!action && <View style={styles.emptyAction}>{action}</View>}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  header: { paddingTop: spacing.md, paddingBottom: spacing.sm },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 0 },
  iconButton: {
    width: touch, height: touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexShrink: 0,
  },
  headerTitles: { flex: 1, minWidth: 0 },
  headerTitle: { color: colors.text, ...type.title },
  headerSub: { color: colors.muted, ...type.body, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 0 },
  primary: {
    minHeight: touch + 4, backgroundColor: colors.accent, borderRadius: radius.md,
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, alignItems: 'center', justifyContent: 'center',
  },
  primaryText: { color: colors.onAccent, fontFamily: fonts.uiBold, fontSize: 15, textAlign: 'center' },
  secondary: {
    minHeight: touch + 4, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    alignItems: 'center', justifyContent: 'center',
  },
  secondaryText: { color: colors.text, fontFamily: fonts.uiSemiBold, fontSize: 15, textAlign: 'center' },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
  chip: {
    minHeight: 38, justifyContent: 'center', borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.lg, marginRight: spacing.sm,
    flexShrink: 0,
  },
  chipActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontFamily: fonts.uiMedium, fontSize: 13 },
  chipTextActive: { color: colors.onAccent, fontFamily: fonts.uiBold },
  avatar: {
    backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: colors.text, fontFamily: fonts.uiSemiBold },
  presence: {
    position: 'absolute', right: 0, bottom: 0, width: 11, height: 11, borderRadius: 6,
    borderWidth: 2, borderColor: colors.bg,
  },
  progressWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minWidth: 0 },
  progressTrack: { flex: 1, minWidth: 0, height: 5, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: colors.accent },
  progressLabel: { color: colors.muted, fontFamily: fonts.ui, fontSize: 12, flexShrink: 0 },
  empty: {
    alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.xl, marginTop: spacing.lg,
  },
  emptyTitle: { color: colors.text, ...type.subheading, textAlign: 'center' },
  emptyBody: { color: colors.muted, ...type.body, textAlign: 'center', marginTop: spacing.sm, maxWidth: 420 },
  emptyAction: { marginTop: spacing.lg, alignSelf: 'stretch' },
  card: {
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: spacing.lg, marginTop: spacing.lg,
  },
});
