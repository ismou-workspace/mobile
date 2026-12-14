import { useConversations, useProjects } from '@ismou-workspace/artemis-contracts/client';
import {
  BarButton,
  Button,
  EmptyState,
  ListRow,
  Loading,
  SectionHeader,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useLocale, useSharedMessages } from '@ismou-workspace/translations/react';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { ChatCircleIcon, PencilSimpleIcon } from 'phosphor-react-native';
import { useLayoutEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ProjectFiles } from '@/drawer/project-files';
import { ProjectMark } from '@/drawer/project-mark';
import { conversationHref, newConversationHref, projectFormHref } from '@/drawer/routes';
import { useMessages } from '@/translations';

/** A project: a new conversation in it, its conversations, its files. */
export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const locale = useLocale();
  const router = useRouter();
  const navigation = useNavigation();
  const projects = useProjects();
  const conversations = useConversations();
  const project = projects.data?.find((found) => found.id === id);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });

  useLayoutEffect(() => {
    navigation.setOptions({
      title: project?.name ?? t.layout.projects,
      headerRight: project
        ? () => (
            <BarButton
              label={shared.common.edit}
              onPress={() => router.navigate(projectFormHref({ projectId: project.id }))}
            >
              <PencilSimpleIcon size={22} color={colors.text} />
            </BarButton>
          )
        : undefined,
    });
  }, [navigation, project, router, colors.text, shared.common.edit, t.layout.projects]);

  if (projects.isError) {
    return (
      <EmptyState
        title={t.projects.loadFailed}
        action={{ label: shared.common.retry, onPress: () => void projects.refetch() }}
      />
    );
  }
  if (projects.isPending) return <Loading />;
  if (!project) {
    return (
      <EmptyState
        title={t.projects.notFound}
        description={t.projects.notFoundDescription}
        action={{
          label: t.projects.startNew,
          onPress: () => router.navigate(newConversationHref()),
        }}
      />
    );
  }

  const ofProject = (conversations.data ?? []).filter(
    (conversation) => conversation.projectId === project.id,
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.page}>
      <View style={styles.intro}>
        <ProjectMark color={project.color} size={40} />
        {project.instructions ? (
          <Text numberOfLines={4} style={[styles.instructions, { color: colors.muted }]}>
            {project.instructions}
          </Text>
        ) : null}
      </View>
      <Button
        label={t.projects.newConversation}
        onPress={() => router.navigate(newConversationHref(project.id))}
      />
      <View style={styles.section}>
        <SectionHeader label={t.projects.conversations} />
        {ofProject.length === 0 ? (
          <Text style={[styles.note, { color: colors.muted }]}>{t.projects.noConversations}</Text>
        ) : (
          ofProject.map((conversation) => (
            <ListRow
              key={conversation.id}
              icon={ChatCircleIcon}
              iconColor={colors.muted}
              title={conversation.title ?? t.conversations.untitled}
              description={day.format(new Date(conversation.updatedAt))}
              onPress={() => router.navigate(conversationHref(conversation.id))}
            />
          ))
        )}
      </View>
      <ProjectFiles projectId={project.id} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 24, paddingBottom: 32 },
  intro: { alignItems: 'center', gap: 12 },
  instructions: { fontSize: 14, textAlign: 'center' },
  section: { gap: 8 },
  note: { fontSize: 14, paddingHorizontal: 12 },
});
