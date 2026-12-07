import {
  MAX_ATTACHMENT_BYTES,
  type Project,
  type ProjectFile,
} from '@ismou-workspace/artemis-contracts';
import {
  ActionSheet,
  Alert,
  Button,
  ChatCircle,
  ColorDot,
  ConfirmDialog,
  DotsThreeVertical,
  EmptyState,
  FileTypeIcon,
  FolderOpen,
  formatRelative,
  IconButton,
  Inline,
  NotePencil,
  Panel,
  PanelScroll,
  PencilSimple,
  Row,
  RowSkeleton,
  Screen,
  SectionLabel,
  Stack,
  showToast,
  Text,
  Trash,
  UploadSimple,
  useTheme,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useQueryClient } from '@tanstack/react-query';
import { getDocumentAsync } from 'expo-document-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import {
  deleteProject,
  deleteProjectFile,
  projectFileContentPath,
  uploadProjectFile,
} from '../../api/artemis';
import { keys, useConversations, useProjectFiles, useProjects } from '../../api/queries';
import { useOpenFile } from '../../features/chat/open-file';
import { titleOf } from '../../features/conversations/conversation-menu';
import { texts } from '../../texts';

const t = texts.projects;
const BYTES_PER_MEGABYTE = 1024 * 1024;

/** The project's files: opened, added from the phone, removed. */
function ProjectFiles({ project }: { project: Project }) {
  const client = useQueryClient();
  const openFile = useOpenFile();
  const files = useProjectFiles(project.id);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState<ProjectFile>();
  const [busy, setBusy] = useState(false);

  const add = async () => {
    const picked = await getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (picked.canceled) return;
    const tooLarge = picked.assets.filter((file) => (file.size ?? 0) > MAX_ATTACHMENT_BYTES);
    if (tooLarge.length > 0) {
      showToast(t.files.tooLarge(MAX_ATTACHMENT_BYTES / BYTES_PER_MEGABYTE), 'danger');
    }
    setUploading(true);
    let failed = false;
    for (const file of picked.assets) {
      if ((file.size ?? 0) > MAX_ATTACHMENT_BYTES) continue;
      try {
        await uploadProjectFile(project.id, {
          uri: file.uri,
          name: file.name,
          type: file.mimeType ?? 'application/octet-stream',
        });
      } catch {
        failed = true;
      }
    }
    setUploading(false);
    if (failed) showToast(t.files.uploadFailed, 'danger');
    await client.invalidateQueries({ queryKey: keys.projectFiles(project.id) });
  };

  return (
    <Stack gap="xs">
      <SectionLabel>{t.files.title}</SectionLabel>
      {uploading ? <Alert tone="info" busy title={t.files.add} /> : null}
      {files.error ? (
        <Alert
          tone="danger"
          icon={WarningCircle}
          title={t.files.loadFailed}
          description={files.error.message}
        />
      ) : null}
      {files.isPending ? <RowSkeleton /> : null}
      {files.data?.length === 0 ? (
        <Text variant="small" tone="muted">
          {t.files.empty}
        </Text>
      ) : null}
      {(files.data ?? []).map((file) => (
        <Row
          key={file.id}
          media={<FileTypeIcon contentType={file.contentType} name={file.name} />}
          title={file.name}
          description={
            file.origin === 'assistant'
              ? t.files.savedByArtemis
              : formatRelative(Date.parse(file.updatedAt))
          }
          onPress={() => openFile(file, projectFileContentPath(project.id, file.id))}
          trailing={
            <IconButton
              icon={Trash}
              label={t.files.remove(file.name)}
              tone="muted"
              onPress={() => setRemoving(file)}
            />
          }
        />
      ))}
      <Inline>
        <Button
          label={t.files.add}
          icon={UploadSimple}
          variant="outline"
          size="sm"
          loading={uploading}
          onPress={() => void add()}
        />
      </Inline>
      <ConfirmDialog
        open={removing !== undefined}
        title={removing ? t.files.remove(removing.name) : ''}
        confirmLabel={texts.phone.screens.remove}
        destructive
        loading={busy}
        onClose={() => setRemoving(undefined)}
        onConfirm={() => {
          if (!removing) return;
          setBusy(true);
          deleteProjectFile(project.id, removing.id)
            .then(() => {
              client.setQueryData<ProjectFile[]>(keys.projectFiles(project.id), (list) =>
                list?.filter((it) => it.id !== removing.id),
              );
              setRemoving(undefined);
            })
            .catch(() => showToast(t.files.removeFailed, 'danger'))
            .finally(() => setBusy(false));
        }}
      />
    </Stack>
  );
}

/** A project: a conversation started in it, its conversations, its files, its instructions. */
export default function ProjectScreen() {
  const router = useRouter();
  const client = useQueryClient();
  const { ink } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const projects = useProjects();
  const conversations = useConversations();
  const project = projects.data?.find((it) => it.id === id);
  const [menu, setMenu] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const own = (conversations.data ?? []).filter((it) => it.projectId === id);

  let content: ReactNode;
  if (project) {
    content = (
      <PanelScroll>
        <Inline gap="sm">
          <ColorDot color={project.color} size={16} />
          <Text variant="title" numberOfLines={2}>
            {project.name}
          </Text>
        </Inline>
        {project.instructions ? (
          <Text variant="small" tone="muted">
            {project.instructions}
          </Text>
        ) : null}
        <Button
          label={t.startNew}
          icon={NotePencil}
          onPress={() => router.navigate({ pathname: '/', params: { project: project.id } })}
        />
        <Stack gap="xs">
          <SectionLabel>{t.conversations}</SectionLabel>
          {conversations.isPending ? <RowSkeleton /> : null}
          {own.map((conversation) => (
            <Row
              key={conversation.id}
              media={<ChatCircle size={24} color={ink.mutedForeground} />}
              title={titleOf(conversation)}
              description={formatRelative(Date.parse(conversation.updatedAt))}
              onPress={() => router.navigate(`/c/${conversation.id}`)}
            />
          ))}
        </Stack>
        <ProjectFiles project={project} />
      </PanelScroll>
    );
  } else if (projects.isPending) {
    content = (
      <PanelScroll>
        <RowSkeleton />
        <RowSkeleton />
      </PanelScroll>
    );
  } else {
    content = (
      <EmptyState
        icon={FolderOpen}
        title={projects.error ? t.loadFailed : t.notFound}
        description={projects.error ? projects.error.message : t.notFoundDescription}
      />
    );
  }

  return (
    <Screen
      title=""
      onBack={() => router.back()}
      actions={
        project ? (
          <IconButton
            icon={DotsThreeVertical}
            label={texts.phone.projectMenu}
            onPress={() => setMenu(true)}
          />
        ) : undefined
      }
    >
      <Panel>{content}</Panel>
      <ActionSheet
        open={menu}
        onClose={() => setMenu(false)}
        actions={[
          {
            label: texts.phone.editProject,
            icon: PencilSimple,
            onPress: () => router.push({ pathname: '/project/edit', params: { id } }),
          },
          {
            label: texts.phone.delete,
            icon: Trash,
            destructive: true,
            onPress: () => setDeleting(true),
          },
        ]}
      />
      <ConfirmDialog
        open={deleting}
        title={t.delete.title(project?.name ?? '')}
        description={t.delete.description}
        confirmLabel={texts.phone.delete}
        destructive
        loading={busy}
        onClose={() => setDeleting(false)}
        onConfirm={() => {
          setBusy(true);
          deleteProject(id)
            .then(() => {
              client.setQueryData<Project[]>(keys.projects, (list) =>
                list?.filter((it) => it.id !== id),
              );
              void client.invalidateQueries({ queryKey: keys.conversations });
              setDeleting(false);
              router.back();
            })
            .catch(() => showToast(t.delete.failed, 'danger'))
            .finally(() => setBusy(false));
        }}
      />
    </Screen>
  );
}
