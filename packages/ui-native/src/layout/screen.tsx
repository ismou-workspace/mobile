import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconButton } from '../components/button';
import { Text } from '../components/text';
import { messages } from '../i18n';
import { ArrowLeft, List } from '../icons';
import { space } from '../theme/theme';
import { Canvas } from './canvas';

export type TopBarProps = {
  /** The screen's name. */
  title?: string;
  /** In place of the title: a search field. */
  titleContent?: ReactNode;
  /** A back arrow on the start side (a screen pushed over another). */
  onBack?: () => void;
  /** The drawer's button on the start side (a screen of the drawer). */
  onMenu?: () => void;
  /** On the end side: icon buttons, the account's avatar. */
  actions?: ReactNode;
};

/**
 * The one top bar of the apps, on the canvas: the drawer's button or a back arrow, the screen's
 * name, its actions. Every screen draws it, so they share its height, inset and title.
 */
export function TopBar({ title, titleContent, onBack, onMenu, actions }: TopBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingTop: insets.top }]}>
      <View style={styles.row}>
        {onBack ? (
          <IconButton icon={ArrowLeft} label={messages.back} onPress={onBack} />
        ) : onMenu ? (
          <IconButton icon={List} label={messages.menu} onPress={onMenu} />
        ) : (
          <View style={styles.spacer} />
        )}
        <View style={styles.title}>
          {titleContent ?? (
            <Text variant="heading" numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
          )}
        </View>
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
    </View>
  );
}

/** A screen: the canvas, its top bar, and below it what the screen shows (usually a `Panel`). */
export function Screen({ children, ...topBar }: TopBarProps & { children?: ReactNode }) {
  return (
    <Canvas>
      <TopBar {...topBar} />
      {children}
    </Canvas>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs, height: 64 },
  spacer: { width: space.sm },
  title: { flex: 1, minWidth: 0, justifyContent: 'center', paddingHorizontal: space.xs },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
