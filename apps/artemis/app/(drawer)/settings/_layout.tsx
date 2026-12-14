import { BackButton, topBarOptions, useColors } from '@ismou-workspace/mobile-ui';
import { Stack, useRouter } from 'expo-router';
import { useMessages } from '@/translations';

/**
 * The settings, a native stack inside the drawer: its pages get the system's back, with its
 * predictive preview; the main page's arrow goes back to the chat.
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
          headerLeft: () => <BackButton onPress={() => router.navigate('/new')} />,
        }}
      />
      <Stack.Screen name="general" options={{ title: t.tabs.general }} />
      <Stack.Screen name="memory/index" options={{ title: t.tabs.memory }} />
      <Stack.Screen name="memory/[id]" options={{ title: t.memory.title }} />
      <Stack.Screen name="skills" options={{ title: t.tabs.skills }} />
      <Stack.Screen name="admin" options={{ title: t.tabs.administration }} />
    </Stack>
  );
}
