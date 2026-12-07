import { scrim } from '@ismou-workspace/mobile-ui';
import { Drawer } from 'expo-router/drawer';
import { useWindowDimensions } from 'react-native';
import { DriveSidebar } from '../../features/drive-sidebar';

/** Drive's places, in a drawer that opens from the menu button or a swipe anywhere on the screen. */
export default function DrawerLayout() {
  const { width } = useWindowDimensions();
  return (
    <Drawer
      drawerContent={(props) => <DriveSidebar {...props} />}
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        // A swipe to the right opens it from anywhere, not only from the screen's edge.
        swipeEdgeWidth: width,
        overlayColor: scrim,
        drawerStyle: { width: Math.min(320, width * 0.85), backgroundColor: 'transparent' },
      }}
    >
      <Drawer.Screen name="index" />
      <Drawer.Screen name="shared" />
    </Drawer>
  );
}
