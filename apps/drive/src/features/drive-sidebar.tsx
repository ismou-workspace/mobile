import {
  HardDrives,
  MagnifyingGlass,
  Sidebar,
  SidebarItem,
  SidebarSection,
  Users,
  useAccount,
} from '@ismou-workspace/mobile-ui';
import { type Href, usePathname, useRouter } from 'expo-router';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import { texts } from './texts';

/** Drive's sidebar: its places (the account's drive, what is shared with it), search, the account. */
export function DriveSidebar({ navigation }: DrawerContentComponentProps) {
  const account = useAccount();
  const router = useRouter();
  const pathname = usePathname();

  const go = (href: Href, push = false) => {
    navigation.closeDrawer();
    if (push) router.push(href);
    else router.navigate(href);
  };

  return (
    <Sidebar account={account} onOpenAccount={() => go('/account', true)}>
      <SidebarSection>
        <SidebarItem
          icon={HardDrives}
          label={texts.myDrive}
          active={pathname === '/'}
          onPress={() => go('/')}
        />
        <SidebarItem
          icon={Users}
          label={texts.shared}
          active={pathname === '/shared'}
          onPress={() => go('/shared')}
        />
        <SidebarItem
          icon={MagnifyingGlass}
          label={texts.search}
          onPress={() => go('/search', true)}
        />
      </SidebarSection>
    </Sidebar>
  );
}
