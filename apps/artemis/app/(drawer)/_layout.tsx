import {
  awaitSidewaysScrolls,
  renderTopBar,
  topBarOptions,
  useColors,
  useSidewaysScrolls,
  useSwipeLocked,
} from '@ismou-workspace/mobile-ui';
import { Drawer } from 'expo-router/drawer';
import { useCallback } from 'react';
import { Dimensions } from 'react-native';
import { ConversationsDrawer } from '@/drawer/conversations-drawer';
import { useMessages } from '@/translations';

/** Artemis once signed in: the chat, its conversations in a drawer, the projects and the settings. */
export default function DrawerLayout() {
  const colors = useColors();
  const t = useMessages();
  // The drawer's swipe is off while a dictation press is held.
  const swipeLocked = useSwipeLocked();
  // Its pan waits for every sideways scroll on screen to fail, natively.
  const scrolls = useSidewaysScrolls();
  // The same function while the scrolls don't change: the drawer rebuilds its pan only then, and a
  // rebuild during a touch breaks the sideways scroll under the finger.
  const configureGestureHandler = useCallback(
    <Pan,>(pan: Pan): Pan => awaitSidewaysScrolls(pan, scrolls),
    [scrolls],
  );

  return (
    <Drawer
      drawerContent={(props) => <ConversationsDrawer {...props} />}
      screenOptions={{
        ...topBarOptions(colors),
        header: renderTopBar,
        sceneStyle: { backgroundColor: colors.background },
        drawerType: 'front',
        swipeEnabled: !swipeLocked,
        configureGestureHandler,
        // A swipe to the right opens the drawer from anywhere, not only from the left edge.
        swipeEdgeWidth: Dimensions.get('window').width,
        drawerStyle: { backgroundColor: colors.surface, width: 300 },
      }}
    >
      <Drawer.Screen name="new" options={{ title: t.layout.newConversation }} />
      <Drawer.Screen name="c/[id]" options={{ title: t.conversations.untitled }} />
      <Drawer.Screen name="projects/[id]" options={{ title: t.layout.projects }} />
      <Drawer.Screen name="projects/form" options={{ title: t.projects.form.createTitle }} />
      <Drawer.Screen name="rename" options={{ title: t.conversations.rename.title }} />
      <Drawer.Screen name="search" options={{ title: t.search.title }} />
      {/* The settings are a native stack of their own: their headers and back come from it. */}
      <Drawer.Screen name="settings" options={{ headerShown: false }} />
    </Drawer>
  );
}
