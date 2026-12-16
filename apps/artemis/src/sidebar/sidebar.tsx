import { useAppSession } from '@ismou-workspace/app-client';
import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';
import { useConversations } from '@ismou-workspace/artemis-contracts/client';
import { Mascot, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { CaretRightIcon, MagnifyingGlassIcon, PlusIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConversationActionsSheet } from '@/chat/conversation-actions-sheet';
import { isShown, openPanel, showPage, useSpatialState } from '@/spatial/store';
import { useMessages } from '@/translations';
import { AccountAvatar } from './account-avatar';

/**
 * The sidebar: the search, Artemis's main chat (its mascot thinks while the main chat answers), then
 * the side chats under their folded section, each opened in the panel, with a `+` to start one. At
 * its foot, the account (its settings). A long press on a side chat opens its actions.
 */
export function Sidebar() {
  const colors = useColors();
  const t = useMessages();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { account } = useAppSession();
  const { panel } = useSpatialState();
  const conversations = useConversations();
  const [conversationMenu, setConversationMenu] = useState<{
    conversation: ConversationSummary;
    visible: boolean;
  }>();
  // Side chats are folded until opened: the section's own choice, not kept.
  const [sideChatsOpen, setSideChatsOpen] = useState(false);
  const sideChats = (conversations.data ?? []).filter((conversation) => !conversation.isMain);
  const mainRunning = conversations.data?.find((conversation) => conversation.isMain)?.running;

  const header = (
    <View>
      <Pressable
        onPress={() => showPage('home')}
        accessibilityRole="link"
        style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.border }]}
      >
        <Mascot size={28} thinking={mainRunning ?? false} />
        <Text style={styles.title}>{t.layout.appName}</Text>
      </Pressable>
      <View style={styles.sideChatsLabel}>
        <View style={styles.sectionRow}>
          <Pressable
            onPress={() => setSideChatsOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityLabel={t.chats.section}
            accessibilityState={{ expanded: sideChatsOpen }}
            hitSlop={6}
            style={styles.sectionToggle}
          >
            <Text style={[styles.sectionLabel, { color: colors.muted }]}>{t.chats.section}</Text>
            <View style={{ transform: [{ rotate: sideChatsOpen ? '90deg' : '0deg' }] }}>
              <CaretRightIcon size={12} color={colors.muted} />
            </View>
          </Pressable>
          <Pressable
            onPress={() => openPanel({ kind: 'new', session: String(Date.now()) })}
            accessibilityRole="button"
            accessibilityLabel={t.chats.new}
            hitSlop={10}
            style={styles.sectionAction}
          >
            <PlusIcon size={18} color={colors.muted} />
          </Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.surface, paddingTop: insets.top + 8 }]}>
      <Pressable
        onPress={() => router.push('/search')}
        accessibilityRole="search"
        accessibilityLabel={t.layout.search}
        style={[styles.search, { backgroundColor: colors.background, borderColor: colors.border }]}
      >
        <MagnifyingGlassIcon size={18} color={colors.muted} />
        <Text style={[styles.searchText, { color: colors.muted }]}>{t.search.placeholder}</Text>
      </Pressable>

      <FlatList
        data={sideChatsOpen ? sideChats : []}
        keyExtractor={(conversation) => conversation.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={header}
        ListEmptyComponent={
          !sideChatsOpen ? undefined : conversations.isPending ? (
            <ActivityIndicator style={styles.loading} color={colors.accent} />
          ) : conversations.isError ? (
            <Pressable onPress={() => void conversations.refetch()} style={styles.item}>
              <Text style={{ color: colors.danger }}>{t.layout.conversationsFailed}</Text>
            </Pressable>
          ) : (
            <Text style={[styles.hint, { color: colors.muted }]}>{t.chats.none}</Text>
          )
        }
        renderItem={({ item: conversation }) => {
          const active = isShown({ kind: 'conversation', conversationId: conversation.id }, panel);
          const title = conversation.title ?? t.conversations.untitled;
          const unread = conversation.unread && !conversation.running && !active;
          return (
            <Pressable
              onPress={() => openPanel({ kind: 'conversation', conversationId: conversation.id })}
              onLongPress={() => setConversationMenu({ conversation, visible: true })}
              accessibilityRole="link"
              accessibilityLabel={unread ? `${title}, ${t.chats.unread}` : title}
              accessibilityState={{ selected: active }}
              style={[styles.item, active && { backgroundColor: colors.border }]}
            >
              <Text numberOfLines={1} style={styles.title}>
                {title}
              </Text>
              {conversation.running ? (
                <ActivityIndicator size="small" color={colors.muted} />
              ) : unread ? (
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
          onPress={() => router.push('/settings')}
          accessibilityRole="link"
          accessibilityLabel={t.layout.account(account.name)}
          hitSlop={8}
        >
          <AccountAvatar size={48} />
        </Pressable>
      </View>

      {conversationMenu ? (
        <ConversationActionsSheet
          conversation={conversationMenu.conversation}
          visible={conversationMenu.visible}
          onClose={() => setConversationMenu({ ...conversationMenu, visible: false })}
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
  sectionAction: { padding: 4 },
  sideChatsLabel: { paddingTop: 16, paddingBottom: 4 },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 28,
    paddingHorizontal: 12,
  },
  sectionToggle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionLabel: { fontSize: 13, fontWeight: '500' },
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
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 16,
    paddingHorizontal: 4,
  },
});
