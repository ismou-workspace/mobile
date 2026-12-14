import { renderTopBar, TabBar, topBarOptions, useColors } from '@ismou-workspace/mobile-ui';
import { Tabs, useRouter } from 'expo-router';
import { GearSixIcon, LockKeyIcon, ShuffleIcon } from 'phosphor-react-native';
import { useMessages } from '../../src/translations';

/** Where each tab's key goes: the items are the tabs' index. */
const TAB_PATHS: Record<string, string> = {
  index: '/',
  generator: '/generator',
  settings: '/settings',
};

/** The three tabs: the items, the generator, the settings. */
export default function TabsLayout() {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{
        ...topBarOptions(colors),
        header: renderTopBar,
        sceneStyle: { backgroundColor: colors.background },
      }}
      tabBar={({ state }) => (
        <TabBar
          tabs={[
            { key: 'index', label: t.tabs.items, icon: LockKeyIcon },
            { key: 'generator', label: t.tabs.generator, icon: ShuffleIcon },
            { key: 'settings', label: t.tabs.settings, icon: GearSixIcon },
          ]}
          active={state.routes[state.index]?.name ?? 'index'}
          onChange={(key) => router.navigate(TAB_PATHS[key] ?? '/')}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: t.items.title }} />
      <Tabs.Screen name="generator" options={{ title: t.generator.title }} />
      <Tabs.Screen name="settings" options={{ title: t.settings.title }} />
    </Tabs>
  );
}
