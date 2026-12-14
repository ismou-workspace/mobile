import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Icon } from './action-sheet';
import { Text } from './text';
import { useColors } from './theme';

export interface TabBarItem<K extends string> {
  key: K;
  label: string;
  icon: Icon;
}

/**
 * The bottom bar of an app's tabs, two to five: each tab its icon and its label. The active tab takes
 * the primary, its icon filled. The bar keeps clear of the phone's gesture bar.
 */
export function TabBar<K extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: readonly TabBarItem<K>[];
  active: K;
  onChange: (key: K) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {tabs.map((tab) => {
        const selected = tab.key === active;
        const ink = selected ? colors.accent : colors.muted;
        const TabIcon = tab.icon;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={styles.tab}
          >
            <TabIcon size={24} color={ink} weight={selected ? 'fill' : 'regular'} />
            <Text style={[styles.label, { color: ink }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingTop: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: { flex: 1, alignItems: 'center', gap: 4 },
  label: { fontSize: 12, fontWeight: '500' },
});
