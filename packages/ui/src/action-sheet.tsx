import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CheckIcon, type IconProps } from 'phosphor-react-native';
import { type ComponentType, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './text';
import { useColors } from './theme';

const OPEN_MS = 260;
const CLOSE_MS = 200;
/** Before the sheet is measured: far enough below the screen that it starts hidden. */
const HIDDEN_OFFSET = 480;

/** An icon of Phosphor's set. */
export type Icon = ComponentType<IconProps>;

/**
 * The bottom sheet of options, opened by a long press or a menu button: tap outside (or press
 * back) to close it. It slides up by its own height; the backdrop only fades.
 */
export function ActionSheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const shared = useSharedMessages();
  const colors = useColors();
  // The Modal stays mounted while the sheet slides away, then unmounts.
  const [mounted, setMounted] = useState(visible);
  // 0 closed, 1 open: the backdrop's opacity; the sheet moves by (1 - value) of its height.
  const progress = useRef(new Animated.Value(0)).current;
  const [sheetHeight, setSheetHeight] = useState(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: OPEN_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      return;
    }
    Animated.timing(progress, {
      toValue: 0,
      duration: CLOSE_MS,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setMounted(false);
    });
  }, [visible, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [sheetHeight || HIDDEN_OFFSET, 0],
  });

  return (
    <Modal visible={mounted} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.modal}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityLabel={shared.common.close}
          />
        </Animated.View>
        <Animated.View
          onLayout={(event: LayoutChangeEvent) => setSheetHeight(event.nativeEvent.layout.height)}
          style={[styles.sheet, { backgroundColor: colors.surface, transform: [{ translateY }] }]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

/**
 * An option of an action sheet: its icon, its label, a line under it. `selected` marks the current choice of a
 * picker; `checked` makes it a switch, on or off.
 */
export function ActionSheetOption({
  label,
  description,
  icon: OptionIcon,
  onPress,
  destructive = false,
  selected = false,
  checked,
  color,
}: {
  label: string;
  description?: string;
  icon: Icon;
  onPress: () => void;
  destructive?: boolean;
  selected?: boolean;
  checked?: boolean;
  /** The icon's colour when it isn't the label's (a project's folder takes the project's). */
  color?: string;
}) {
  const colors = useColors();
  const tone = destructive ? colors.danger : selected ? colors.accent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={checked === undefined ? 'button' : 'checkbox'}
      accessibilityState={checked === undefined ? { selected } : { checked }}
      android_ripple={{ color: colors.border }}
      style={[styles.option, styles.optionRow]}
    >
      <View style={styles.optionLead}>
        <OptionIcon size={18} color={color ?? tone} />
        <View style={styles.optionTexts}>
          <Text style={[styles.optionText, { color: tone }]}>{label}</Text>
          {description ? (
            <Text style={[styles.optionDescription, { color: colors.muted }]}>{description}</Text>
          ) : null}
        </View>
      </View>
      {checked !== undefined ? (
        <CheckIcon size={18} color={checked ? colors.accent : 'transparent'} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.35)' },
  // The rows reach the sheet's edges: each insets its own text.
  sheet: {
    width: '100%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 32,
    paddingTop: 10,
    gap: 8,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
    marginBottom: 8,
  },
  option: { width: '100%', alignSelf: 'stretch', paddingVertical: 14, paddingHorizontal: 24 },
  optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionLead: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  optionTexts: { flexShrink: 1 },
  optionText: { fontSize: 16 },
  optionDescription: { fontSize: 13 },
});
