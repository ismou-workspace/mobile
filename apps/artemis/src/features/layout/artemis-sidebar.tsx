import {
  Folder,
  Gear,
  MagnifyingGlass,
  NotePencil,
  Plus,
  Sidebar,
  SidebarItem,
  SidebarSection,
  useAccount,
  useTheme,
} from '@ismou-workspace/mobile-ui';
import { type Href, useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import { useConversations, useProjects } from '../../api/queries';
import { texts } from '../../texts';
import { titleOf, useConversationMenu } from '../conversations/conversation-menu';

const t = texts.layout;

/**
 * Artemis's sidebar: a new conversation, the search, the projects, the conversations (a long
 * press on one: its menu), the settings, the account.
 */
export function ArtemisSidebar({ navigation }: DrawerContentComponentProps) {
  const account = useAccount();
  const router = useRouter();
  const pathname = usePathname();
  const { project } = useGlobalSearchParams<{ project?: string }>();
  const { palette } = useTheme();
  const conversations = useConversations();
  const projects = useProjects();
  const menu = useConversationMenu((id) => {
    if (pathname === `/c/${id}`) router.navigate('/');
  });

  const go = (href: Href, push = false) => {
    navigation.closeDrawer();
    if (push) router.push(href);
    else router.navigate(href);
  };

  return (
    <>
      <Sidebar account={account} onOpenAccount={() => go('/account', true)}>
        <SidebarSection>
          <SidebarItem
            icon={NotePencil}
            label={t.newConversation}
            active={pathname === '/' && !project}
            onPress={() => go({ pathname: '/', params: {} })}
          />
          <SidebarItem
            icon={MagnifyingGlass}
            label={texts.phone.search}
            onPress={() => go('/search', true)}
          />
          <SidebarItem icon={Gear} label={t.settings} onPress={() => go('/settings', true)} />
        </SidebarSection>
        <SidebarSection label={t.projects}>
          {(projects.data ?? []).map((it) => (
            <SidebarItem
              key={it.id}
              icon={Folder}
              iconColor={palette[it.color].solid}
              label={it.name}
              onPress={() => go(`/project/${it.id}`, true)}
            />
          ))}
          <SidebarItem icon={Plus} label={t.newProject} onPress={() => go('/project/edit', true)} />
        </SidebarSection>
        <SidebarSection label={t.conversations}>
          {(conversations.data ?? []).map((conversation) => (
            <SidebarItem
              key={conversation.id}
              label={titleOf(conversation)}
              active={pathname === `/c/${conversation.id}`}
              onPress={() => go(`/c/${conversation.id}`)}
              onLongPress={() => menu.open(conversation)}
            />
          ))}
        </SidebarSection>
      </Sidebar>
      {menu.sheets}
    </>
  );
}
