import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CaretLeftIcon, ListIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, type TextStyle, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { geistFamily } from './fonts';
import { Text } from './text';
import { type Palette, useColors } from './theme';

/*
 * The one top bar of the app: every screen draws its header with it (the `header` option of its
 * screen), so they share its height, its safe-area inset and its title.
 */

/** The header's size, below the status bar. */
const BAR_HEIGHT = 56;
/** The width of the side slots: the title starts at the same place with a button or without. */
const SLOT_WIDTH = 48;

/** What the header reads of a screen's options: React Navigation's header options. */
export interface TopBarProps {
  options: {
    title?: string;
    headerTitle?: string | ((props: { children: string; tintColor?: string }) => ReactNode);
    /** A line under the title, muted (what an agent is doing now). */
    headerSubtitle?: ReactNode;
    headerLeft?: (props: { canGoBack?: boolean; tintColor?: string }) => ReactNode;
    headerRight?: (props: { tintColor?: string }) => ReactNode;
    headerTitleStyle?: TextStyle;
  };
  route: { name: string };
  navigation: { goBack?: () => void; toggleDrawer?: () => void };
  /** Set when the screen can go back (a stack screen that is not the first). */
  back?: { title?: string };
}

/** The options every screen shares: a flat header on the background, its title on the left. */
export function topBarOptions(colors: Palette) {
  return {
    headerStyle: { backgroundColor: colors.background },
    headerShadowVisible: false,
    headerTitleAlign: 'left' as const,
    // A native header (a stack's) draws its title itself: in Geist's medium, by its family.
    headerTitleStyle: { fontSize: 22, fontFamily: geistFamily('500') },
    headerTintColor: colors.text,
  };
}

/** The `header` option of every screen: React Navigation's header props are looser. */
export function renderTopBar(props: unknown): ReactNode {
  return <TopBar {...(props as TopBarProps)} />;
}

/**
 * The header. On its left, the screen's `headerLeft`, else a back arrow on a stack screen, else
 * the drawer's menu button. Its title is the screen's `headerTitle`, else its title.
 */
export function TopBar({ options, route, navigation, back }: TopBarProps) {
  const insets = useSafeAreaInsets();
  const shared = useSharedMessages();
  const colors = useColors();
  const tint = colors.text;

  const label = options.title ?? route.name;
  const title =
    typeof options.headerTitle === 'function' ? (
      options.headerTitle({ children: label, tintColor: tint })
    ) : (
      <Text numberOfLines={1} style={[styles.title, options.headerTitleStyle]}>
        {options.headerTitle ?? label}
      </Text>
    );

  let left: ReactNode = null;
  if (options.headerLeft) {
    left = options.headerLeft({ canGoBack: Boolean(back), tintColor: tint });
  } else if (back && navigation.goBack) {
    left = (
      <BarButton label={shared.common.back} onPress={() => navigation.goBack?.()}>
        <CaretLeftIcon size={24} color={tint} />
      </BarButton>
    );
  } else if (navigation.toggleDrawer) {
    left = (
      <BarButton
        label={shared.ui.appFrame.openNavigation}
        onPress={() => navigation.toggleDrawer?.()}
      >
        <ListIcon size={24} color={tint} />
      </BarButton>
    );
  }
  const right = options.headerRight ? options.headerRight({ tintColor: tint }) : null;

  return (
    <View style={{ backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={styles.row}>
        <View style={[styles.slot, styles.leftSlot]}>{left}</View>
        <View style={styles.center}>
          {title}
          {options.headerSubtitle ?? null}
        </View>
        <View style={[styles.slot, styles.rightSlot]}>{right}</View>
      </View>
    </View>
  );
}

/** A button of the top bar: an icon, named for screen readers. */
export function BarButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={styles.button}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: BAR_HEIGHT },
  slot: { width: SLOT_WIDTH, height: BAR_HEIGHT, justifyContent: 'center' },
  leftSlot: { alignItems: 'flex-start' },
  rightSlot: { alignItems: 'flex-end' },
  center: { flex: 1, minWidth: 0, justifyContent: 'center' },
  button: { width: SLOT_WIDTH, height: BAR_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '500' },
});
