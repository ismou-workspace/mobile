import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import { AccountAvatar, space, usePalette } from '@ismou-workspace/mobile-ui';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { texts } from './texts';

/** A screen's title, Back when it has somewhere to go back to, and its actions. */
export function Header({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  children?: ReactNode;
}) {
  const palette = usePalette();
  return (
    <View style={styles.header}>
      {onBack ? <HeaderButton label={texts.back} glyph="←" onPress={onBack} /> : null}
      <Text numberOfLines={1} style={[styles.title, { color: palette.text }]}>
        {title}
      </Text>
      <View style={styles.actions}>{children}</View>
    </View>
  );
}

export function HeaderButton({
  label,
  glyph,
  onPress,
}: {
  label: string;
  glyph: string;
  onPress: () => void;
}) {
  const palette = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: palette.surface }]}
    >
      <Text style={[styles.glyph, { color: palette.text }]}>{glyph}</Text>
    </Pressable>
  );
}

/** The account's avatar, opening the account. */
export function AccountButton({
  account,
  onPress,
}: {
  account: IsmouAccount;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texts.account}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <AccountAvatar account={account} size={32} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.sm,
    minHeight: 56,
  },
  title: { flex: 1, fontSize: 20, fontWeight: '600', paddingHorizontal: space.sm },
  actions: { flexDirection: 'row', gap: space.xs },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: { fontSize: 22 },
});
