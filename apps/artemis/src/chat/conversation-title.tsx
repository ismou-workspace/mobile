import type { ConversationSummary, Project } from '@ismou-workspace/artemis-contracts';
import { useProjects } from '@ismou-workspace/artemis-contracts/client';
import { PROJECT_COLOR_HEX, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { DotsThreeVerticalIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ConversationActionsSheet } from '@/drawer/conversation-actions-sheet';
import { newConversationHref } from '@/drawer/routes';
import { useMessages } from '@/translations';

/** The project a conversation is in, once the projects are known. */
export function useProjectOf(projectId: string | null | undefined): Project | undefined {
  const projects = useProjects();
  return projectId ? projects.data?.find((project) => project.id === projectId) : undefined;
}

/**
 * A project as a conversation's top bar shows it: its name in a tint of its colour. Tapping it
 * opens a new conversation in the project.
 */
export function ProjectBadge({ project }: { project: Pick<Project, 'id' | 'name' | 'color'> }) {
  const router = useRouter();
  const t = useMessages().thread;
  const tint = PROJECT_COLOR_HEX[project.color];
  return (
    <Pressable
      onPress={() => router.navigate(newConversationHref(project.id))}
      accessibilityRole="link"
      accessibilityLabel={t.openProject(project.name)}
      hitSlop={6}
      style={[styles.badge, { backgroundColor: `${tint}26`, borderColor: tint }]}
    >
      <View style={[styles.dot, { backgroundColor: tint }]} />
      <Text numberOfLines={1} style={styles.badgeName}>
        {project.name}
      </Text>
    </Pressable>
  );
}

/**
 * A conversation's title in the top bar, its project's badge after it. A long press opens its
 * actions (rename, move, delete), as the menu button does.
 */
export function ConversationTitle({ conversation }: { conversation: ConversationSummary }) {
  const t = useMessages();
  const project = useProjectOf(conversation.projectId);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onLongPress={() => setOpen(true)}
        accessibilityHint={t.thread.options}
        style={styles.row}
      >
        <Text numberOfLines={1} style={styles.title}>
          {conversation.title ?? t.conversations.untitled}
        </Text>
        {project ? <ProjectBadge project={project} /> : null}
      </Pressable>
      <ConversationActionsSheet
        conversation={conversation}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/** The top bar's button opening the conversation's actions. */
export function ConversationMenuButton({ conversation }: { conversation: ConversationSummary }) {
  const colors = useColors();
  const t = useMessages().thread;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t.conversationActions}
        hitSlop={8}
        style={styles.menu}
      >
        <DotsThreeVerticalIcon size={22} color={colors.text} weight="bold" />
      </Pressable>
      <ConversationActionsSheet
        conversation={conversation}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  // The size and weight of the header's own title.
  title: { fontSize: 22, fontWeight: '500', flexShrink: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 160,
    flexShrink: 0,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badgeName: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  menu: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
});
