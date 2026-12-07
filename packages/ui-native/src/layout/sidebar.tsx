import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsmouApp } from '../app/context';
import { AccountAvatar, AppMark } from '../components/marks';
import { Text } from '../components/text';
import { messages } from '../i18n';
import type { Icon } from '../icons';
import { radius, space, useTheme } from '../theme/theme';
import { Canvas } from './canvas';

/**
 * The app's sidebar, drawn in the drawer: on the canvas, the app's mark and name on top, then its
 * places, and at the bottom the account and the credit.
 */
export function Sidebar({
  children,
  account,
  onOpenAccount,
}: {
  children: ReactNode;
  account: IsmouAccount;
  onOpenAccount: () => void;
}) {
  const { app, name } = useIsmouApp();
  const insets = useSafeAreaInsets();
  return (
    <Canvas style={styles.sidebar}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + space.md }]}>
        <View style={styles.brand}>
          <AppMark app={app} size={32} />
          <Text variant="subheading">{name}</Text>
        </View>
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.sm }]}>
        <SidebarAccount account={account} onPress={onOpenAccount} />
        <Text variant="caption" tone="muted" align="center">
          {messages.credit}
        </Text>
      </View>
    </Canvas>
  );
}

/** A group of the sidebar's places, under its label. */
export function SidebarSection({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {label ? (
        <View style={styles.sectionLabel}>
          <Text variant="captionLabel" tone="muted">
            {label}
          </Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/**
 * A place of the app. The current one is a white pill on the canvas, its icon filled in the primary.
 * Without an icon (a conversation of a list), its label alone.
 */
export function SidebarItem({
  icon: IconComponent,
  iconColor,
  label,
  active = false,
  onPress,
  onLongPress,
  trailing,
}: {
  icon?: Icon;
  /** The icon's own colour (a project's), active or not. */
  iconColor?: string;
  label: string;
  active?: boolean;
  onPress: () => void;
  /** What can be done with it: its menu. */
  onLongPress?: () => void;
  trailing?: ReactNode;
}) {
  const { primary, ink } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.item,
        IconComponent ? undefined : styles.textItem,
        active
          ? [styles.activeItem, { backgroundColor: ink.panel }]
          : pressed && { backgroundColor: ink.sidebarAccent },
      ]}
    >
      {IconComponent ? (
        <IconComponent
          size={22}
          color={iconColor ?? (active ? primary.solid : ink.sidebarForeground)}
          weight={active || iconColor ? 'fill' : 'regular'}
        />
      ) : null}
      <Text
        variant="label"
        color={active ? ink.sidebarAccentForeground : ink.sidebarForeground}
        numberOfLines={1}
        style={styles.itemLabel}
      >
        {label}
      </Text>
      {trailing}
    </Pressable>
  );
}

/** The account at the sidebar's foot: its avatar, name and email, opening the account. */
function SidebarAccount({ account, onPress }: { account: IsmouAccount; onPress: () => void }) {
  const { ink } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={messages.account.title}
      onPress={onPress}
      style={({ pressed }) => [styles.account, pressed && { backgroundColor: ink.sidebarAccent }]}
    >
      <AccountAvatar account={account} size={40} />
      <View style={styles.accountText}>
        <Text variant="smallLabel" numberOfLines={1}>
          {account.displayName}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {account.name}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    borderTopRightRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    overflow: 'hidden',
  },
  content: { paddingHorizontal: 12, gap: space.lg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: space.sm },
  section: { gap: 2 },
  sectionLabel: { paddingHorizontal: space.md, paddingBottom: space.xs },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 48,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  textItem: { height: 44 },
  activeItem: {
    elevation: 1,
    shadowColor: '#0d111b',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  itemLabel: { flex: 1 },
  footer: { paddingHorizontal: 12, gap: space.sm },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: space.sm,
    borderRadius: radius.xl,
  },
  accountText: { flex: 1, minWidth: 0 },
});
