import { useAppSession } from '@ismou-workspace/app-client';
import type { ConversationSummary, Project } from '@ismou-workspace/artemis-contracts';
import { useConversations, useProjects } from '@ismou-workspace/artemis-contracts/client';
import { SectionHeader, Text, useColors } from '@ismou-workspace/mobile-ui';
import { type Href, usePathname, useRouter } from 'expo-router';
import type { DrawerContentComponentProps } from 'expo-router/drawer';
import { MagnifyingGlassIcon, PlusIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMessages } from '@/translations';
import { AccountAvatar } from './account-avatar';
import { ConversationActionsSheet } from './conversation-actions-sheet';
import { ProjectActionsSheet } from './project-actions-sheet';
import { ProjectBar, ProjectMark } from './project-mark';
import { conversationHref, newConversationHref, projectFormHref, projectHref } from './routes';

/** A sheet of actions: what it is for, kept while it slides away. */
type Menu<Item> = { item: Item; visible: boolean } | undefined;

/**
 * The drawer: the search, the account's projects (each opens its page) and its conversations,
 * then the account (its settings) and a new conversation. A long press on a project or a
 * conversation opens its actions. The marks of answers being written, or ended unseen, follow the
 * server live.
 */
export function ConversationsDrawer(props: DrawerContentComponentProps) {
  const colors = useColors();
  const t = useMessages();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const { account } = useAppSession();
  const conversations = useConversations();
  const projects = useProjects();
  const [conversationMenu, setConversationMenu] = useState<Menu<ConversationSummary>>();
  const [projectMenu, setProjectMenu] = useState<Menu<Project>>();
  const projectList = projects.data ?? [];
  const colorOf = (projectId: string | null) =>
    projectList.find((project) => project.id === projectId)?.color;

  const go = (href: Href) => {
    router.navigate(href);
    props.navigation.closeDrawer();
  };

  const header = (
    <View style={styles.sections}>
      <SectionHeader
        label={t.layout.projects}
        action={
          <Pressable
            onPress={() => go(projectFormHref())}
            accessibilityRole="button"
            accessibilityLabel={t.layout.newProject}
            hitSlop={10}
            style={styles.sectionAction}
          >
            <PlusIcon size={18} color={colors.muted} />
          </Pressable>
        }
      />
      {projects.data?.length === 0 ? (
        <Text style={[styles.hint, { color: colors.muted }]}>{t.layout.noProjects}</Text>
      ) : null}
      {projectList.map((project) => {
        const active = pathname === String(projectHref(project.id));
        return (
          <Pressable
            key={project.id}
            onPress={() => go(projectHref(project.id))}
            onLongPress={() => setProjectMenu({ item: project, visible: true })}
            accessibilityRole="link"
            accessibilityState={{ selected: active }}
            style={[styles.item, active && { backgroundColor: colors.border }]}
          >
            <ProjectMark color={project.color} />
            <Text numberOfLines={1} style={styles.title}>
              {project.name}
            </Text>
          </Pressable>
        );
      })}
      <View style={styles.conversationsLabel}>
        <SectionHeader label={t.layout.conversations} />
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.surface, paddingTop: insets.top + 8 }]}>
      <Pressable
        onPress={() => go('/search')}
        accessibilityRole="search"
        accessibilityLabel={t.layout.search}
        style={[styles.search, { backgroundColor: colors.background, borderColor: colors.border }]}
      >
        <MagnifyingGlassIcon size={18} color={colors.muted} />
        <Text style={[styles.searchText, { color: colors.muted }]}>{t.search.placeholder}</Text>
      </Pressable>

      <FlatList
        data={conversations.data ?? []}
        keyExtractor={(conversation) => conversation.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListEmptyComponent={
          conversations.isPending ? (
            <ActivityIndicator style={styles.loading} color={colors.accent} />
          ) : conversations.isError ? (
            <Pressable onPress={() => void conversations.refetch()} style={styles.item}>
              <Text style={{ color: colors.danger }}>{t.layout.conversationsFailed}</Text>
            </Pressable>
          ) : (
            <Text style={[styles.hint, { color: colors.muted }]}>{t.layout.noConversations}</Text>
          )
        }
        renderItem={({ item: conversation }) => {
          const active = pathname === String(conversationHref(conversation.id));
          const color = colorOf(conversation.projectId);
          const title = conversation.title ?? t.conversations.untitled;
          const mark = conversation.running
            ? t.conversations.running
            : conversation.unread && !active
              ? t.conversations.unread
              : undefined;
          return (
            <Pressable
              onPress={() => go(conversationHref(conversation.id))}
              onLongPress={() => setConversationMenu({ item: conversation, visible: true })}
              accessibilityRole="link"
              accessibilityLabel={mark ? `${title}, ${mark}` : title}
              accessibilityState={{ selected: active }}
              style={[styles.item, active && { backgroundColor: colors.border }]}
            >
              {color ? <ProjectBar color={color} /> : null}
              <Text numberOfLines={1} style={styles.title}>
                {title}
              </Text>
              {conversation.running ? (
                <ActivityIndicator size="small" color={colors.muted} />
              ) : mark ? (
                <View style={[styles.unread, { backgroundColor: colors.accent }]} />
              ) : null}
            </Pressable>
          );
        }}
      />

      <View
        style={[
          styles.footer,
          { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <Pressable
          onPress={() => go('/settings')}
          accessibilityRole="link"
          accessibilityLabel={t.layout.account(account.name)}
          hitSlop={8}
        >
          <AccountAvatar size={48} />
        </Pressable>
        <Pressable
          onPress={() => go(newConversationHref())}
          accessibilityRole="button"
          style={[styles.newButton, { backgroundColor: colors.accent }]}
        >
          <PlusIcon size={20} color={colors.accentText} />
          <Text style={[styles.newButtonText, { color: colors.accentText }]}>
            {t.layout.newConversation}
          </Text>
        </Pressable>
      </View>

      {conversationMenu ? (
        <ConversationActionsSheet
          conversation={conversationMenu.item}
          visible={conversationMenu.visible}
          onClose={() => setConversationMenu({ ...conversationMenu, visible: false })}
        />
      ) : null}
      {projectMenu ? (
        <ProjectActionsSheet
          project={projectMenu.item}
          visible={projectMenu.visible}
          onClose={() => setProjectMenu({ ...projectMenu, visible: false })}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  searchText: { fontSize: 15 },
  list: { paddingVertical: 8 },
  sections: { paddingTop: 4 },
  conversationsLabel: { paddingTop: 16, paddingBottom: 4 },
  sectionAction: { padding: 4 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  title: { fontSize: 15, flexShrink: 1, flexGrow: 1 },
  unread: { width: 8, height: 8, borderRadius: 4 },
  hint: { padding: 12, fontSize: 14 },
  loading: { marginTop: 24 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    paddingHorizontal: 4,
  },
  newButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  newButtonText: { fontSize: 16, fontWeight: '600' },
});
