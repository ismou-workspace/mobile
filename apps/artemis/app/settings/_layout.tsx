import { BackButton, topBarOptions, useColors } from '@ismou-workspace/mobile-ui';
import { Stack, useRouter } from 'expo-router';
import { useMessages } from '@/translations';

/**
 * The settings, a native stack pushed over the home: its pages get the system's back, with its
 * predictive preview; the main page's arrow goes back where the settings were opened from.
 */
export default function SettingsLayout() {
  const colors = useColors();
  const router = useRouter();
  const t = useMessages().settings;
  return (
    <Stack
      screenOptions={{
        ...topBarOptions(colors),
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: t.title,
          headerLeft: () => <BackButton onPress={() => router.back()} />,
        }}
      />
      <Stack.Screen name="memory/index" options={{ title: t.tabs.memory }} />
      <Stack.Screen name="memory/[id]" options={{ title: t.memory.title }} />
      <Stack.Screen name="skills" options={{ title: t.tabs.skills }} />
      <Stack.Screen name="conversations" options={{ title: t.tabs.conversations }} />
      <Stack.Screen name="admin" options={{ title: t.tabs.administration }} />
      <Stack.Screen name="providers/index" options={{ title: t.providers.add }} />
      <Stack.Screen name="providers/[service]" options={{ title: '' }} />
    </Stack>
  );
}
