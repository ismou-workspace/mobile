import { useAppSession } from '@ismou-workspace/app-client';
import type { Project, TemporaryMode } from '@ismou-workspace/artemis-contracts';
import { useConversations, useProjects } from '@ismou-workspace/artemis-contracts/client';
import {
  ActionSheet,
  ActionSheetOption,
  BrandMark,
  Button,
  PROJECT_COLOR_HEX,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { type Href, useRouter } from 'expo-router';
import { FolderIcon, PlusIcon, XIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { conversationHref, projectFormHref, projectHref } from '@/drawer/routes';
import { useMessages } from '@/translations';
import { TemporaryChatNotice } from './temporary-chat';

/** How many of a project's conversations show under its new conversation. */
const RECENTS = 4;

/**
 * Before the first message: the mascot (in the project's colour), what to do, and, for a new
 * conversation, its project or what a temporary one is. When Artemis can't answer, why, and the
 * way to its settings for administrators.
 */
export function ChatIntro({
  canSend,
  project,
  onProjectChange,
  temporary,
}: {
  canSend: boolean;
  /** The project the conversation starts in. */
  project?: Project;
  /** Given, the project can be picked (a new conversation). */
  onProjectChange?: (projectId: string | undefined) => void;
  temporary?: TemporaryMode;
}) {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const { administrator } = useAppSession();

  return (
    <View style={styles.intro}>
      <BrandMark size={72} tint={project ? PROJECT_COLOR_HEX[project.color] : undefined} />
      {canSend ? (
        <>
          <Text style={styles.title}>{t.thread.emptyTitle}</Text>
          <Text style={[styles.body, { color: colors.muted }]}>{t.thread.emptyBody}</Text>
          {temporary ? (
            <TemporaryChatNotice mode={temporary} />
          ) : onProjectChange ? (
            <ProjectPicker project={project} onChange={onProjectChange} />
          ) : null}
          {project && !temporary ? <ProjectRecents projectId={project.id} /> : null}
        </>
      ) : (
        <>
          <Text style={[styles.body, { color: colors.muted }]}>
            {administrator ? t.chat.intro.unavailableForAdministrators : t.chat.intro.unavailable}
          </Text>
          {administrator ? (
            <View style={styles.setUp}>
              <Button
                label={t.chat.intro.setUp}
                tone="secondary"
                onPress={() => router.push('/settings/admin' as Href)}
              />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

/**
 * The project of a new conversation: "Select a project" opens a sheet of them (no project, the
 * projects, a new one); picked, its badge in its colour, which removes it.
 */
function ProjectPicker({
  project,
  onChange,
}: {
  project: Project | undefined;
  onChange: (projectId: string | undefined) => void;
}) {
  const colors = useColors();
  const t = useMessages().thread;
  const router = useRouter();
  const projects = useProjects().data ?? [];
  const [open, setOpen] = useState(false);

  if (project) {
    const tint = PROJECT_COLOR_HEX[project.color];
    return (
      <Pressable
        onPress={() => onChange(undefined)}
        accessibilityRole="button"
        accessibilityLabel={t.removeProject(project.name)}
        style={[styles.badge, { backgroundColor: `${tint}26`, borderColor: tint }]}
      >
        <FolderIcon size={18} color={tint} weight="fill" />
        <Text numberOfLines={1} style={styles.badgeName}>
          {project.name}
        </Text>
        <XIcon size={16} color={colors.muted} />
      </Pressable>
    );
  }

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        style={[styles.pill, { borderColor: colors.border, backgroundColor: colors.surface }]}
      >
        <Text style={styles.pillText}>{t.selectProject}</Text>
      </Pressable>
      <ActionSheet visible={open} onClose={() => setOpen(false)}>
        <Text style={[styles.sheetTitle, { color: colors.muted }]}>{t.project}</Text>
        <ActionSheetOption label={t.noProject} icon={XIcon} onPress={() => setOpen(false)} />
        {projects.map((candidate) => (
          <ActionSheetOption
            key={candidate.id}
            label={candidate.name}
            icon={FolderIcon}
            color={PROJECT_COLOR_HEX[candidate.color]}
            onPress={() => {
              setOpen(false);
              onChange(candidate.id);
            }}
          />
        ))}
        <ActionSheetOption
          label={t.newProject}
          icon={PlusIcon}
          onPress={() => {
            setOpen(false);
            router.push(projectFormHref());
          }}
        />
      </ActionSheet>
    </>
  );
}

/** The project's latest conversations, under its new conversation, and the way to them all. */
function ProjectRecents({ projectId }: { projectId: string }) {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const conversations = useConversations();
  if (conversations.isPending) return <ActivityIndicator color={colors.accent} />;
  const inProject = (conversations.data ?? []).filter(
    (conversation) => conversation.projectId === projectId,
  );
  if (inProject.length === 0) return null;

  return (
    <View style={styles.recents}>
      <Text style={[styles.recentsLabel, { color: colors.muted }]}>{t.thread.recents}</Text>
      {inProject.slice(0, RECENTS).map((conversation) => (
        <Pressable
          key={conversation.id}
          onPress={() => router.navigate(conversationHref(conversation.id))}
          accessibilityRole="link"
          android_ripple={{ color: colors.border }}
          style={styles.recent}
        >
          <Text numberOfLines={1} style={styles.recentTitle}>
            {conversation.title ?? t.conversations.untitled}
          </Text>
          {conversation.running ? (
            <ActivityIndicator
              size="small"
              color={colors.muted}
              accessibilityLabel={t.conversations.running}
            />
          ) : conversation.unread ? (
            <View
              style={[styles.unread, { backgroundColor: colors.accent }]}
              accessibilityLabel={t.conversations.unread}
            />
          ) : null}
        </Pressable>
      ))}
      {inProject.length > RECENTS ? (
        <Pressable
          onPress={() => router.navigate(projectHref(projectId))}
          accessibilityRole="button"
          style={styles.more}
        >
          <Text style={[styles.moreText, { color: colors.accent }]}>{t.thread.seeMore}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  title: { fontSize: 22, fontWeight: '600', textAlign: 'center' },
  body: { fontSize: 15, textAlign: 'center' },
  setUp: { alignSelf: 'stretch', marginTop: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginTop: 8,
  },
  pillText: { fontSize: 14, fontWeight: '500' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: 280,
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 6,
    paddingLeft: 12,
    paddingRight: 10,
    marginTop: 8,
  },
  badgeName: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
  sheetTitle: { fontSize: 13, paddingHorizontal: 24, marginBottom: 4 },
  recents: { alignSelf: 'stretch', gap: 2, paddingTop: 16 },
  recentsLabel: { fontSize: 13, fontWeight: '500', paddingHorizontal: 8, paddingBottom: 4 },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    overflow: 'hidden',
  },
  recentTitle: { flexShrink: 1, flexGrow: 1, fontSize: 15 },
  unread: { width: 8, height: 8, borderRadius: 4 },
  more: { alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 8 },
  moreText: { fontSize: 14, fontWeight: '500' },
});
