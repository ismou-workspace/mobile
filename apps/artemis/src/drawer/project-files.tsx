import { MAX_ATTACHMENT_BYTES, MAX_PROJECT_FILES } from '@ismou-workspace/artemis-contracts';
import {
  projectFileContentUrl,
  useDeleteProjectFile,
  useProjectFiles,
  useUploadProjectFiles,
} from '@ismou-workspace/artemis-contracts/client';
import type { Locale } from '@ismou-workspace/contracts';
import { useNativePlatform } from '@ismou-workspace/mobile-platform';
import {
  fileKind,
  ListRow,
  notify,
  SectionHeader,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { getDocumentAsync } from 'expo-document-picker';
import { TrashIcon, UploadSimpleIcon } from 'phosphor-react-native';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { openAppFile } from '@/files/open-app-file';
import { useMessages } from '@/translations';

const UNITS: Record<Locale, readonly string[]> = {
  en: ['B', 'kB', 'MB', 'GB'],
  fr: ['o', 'ko', 'Mo', 'Go'],
};

/** `2.4 MB`, `15 kB` (decimal units, as file managers), in `locale`. */
function formatBytes(bytes: number, locale: Locale): string {
  const units = UNITS[locale];
  let value = bytes;
  let unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  const number = new Intl.NumberFormat(locale, {
    maximumFractionDigits: unit === 0 || value >= 10 ? 0 : 1,
  }).format(value);
  return `${number} ${units[unit]}`;
}

/**
 * A project's files: added here, or saved by Artemis from a conversation. Each conversation of
 * the project finds them in its sandbox. A tap opens one in the phone's apps.
 */
export function ProjectFiles({ projectId }: { projectId: string }) {
  const colors = useColors();
  const t = useMessages();
  const locale = useLocale();
  const { transport } = useNativePlatform();
  const files = useProjectFiles(projectId);
  const upload = useUploadProjectFiles(projectId);
  const remove = useDeleteProjectFile(projectId);
  const full = (files.data?.length ?? 0) >= MAX_PROJECT_FILES;
  const megabytes = MAX_ATTACHMENT_BYTES / 1024 / 1024;

  const add = async () => {
    if (full) {
      notify(t.projects.files.full(MAX_PROJECT_FILES));
      return;
    }
    const picked = await getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (picked.canceled) return;
    const tooLarge = picked.assets.filter((asset) => (asset.size ?? 0) > MAX_ATTACHMENT_BYTES);
    if (tooLarge.length > 0) {
      notify(
        `${t.projects.files.tooLarge(megabytes)}: ${tooLarge.map(({ name }) => name).join(', ')}`,
      );
    }
    const accepted = picked.assets
      .filter((asset) => (asset.size ?? 0) <= MAX_ATTACHMENT_BYTES)
      .map((asset) => ({
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType ?? 'application/octet-stream',
      }));
    if (accepted.length > 0) {
      upload.mutate(accepted, { onError: () => notify(t.projects.files.uploadFailed) });
    }
  };

  const open = (file: { id: string; name: string; contentType: string }) =>
    openAppFile(transport, {
      url: projectFileContentUrl(projectId, file.id),
      name: file.name,
      contentType: file.contentType,
    }).catch(() => notify(t.projects.files.openFailed));

  return (
    <View style={styles.section}>
      <SectionHeader
        label={t.projects.files.title}
        action={
          upload.isPending ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <Pressable
              onPress={() => void add()}
              accessibilityRole="button"
              hitSlop={8}
              style={styles.add}
            >
              <UploadSimpleIcon size={16} color={full ? colors.muted : colors.accent} />
              <Text style={[styles.addText, { color: full ? colors.muted : colors.accent }]}>
                {t.projects.files.add}
              </Text>
            </Pressable>
          )
        }
      />
      {files.isError ? (
        <Text style={[styles.note, { color: colors.danger }]}>{t.projects.files.loadFailed}</Text>
      ) : files.isPending ? (
        <ActivityIndicator color={colors.accent} />
      ) : files.data.length === 0 ? (
        <Text style={[styles.note, { color: colors.muted }]}>{t.projects.files.empty}</Text>
      ) : (
        files.data.map((file) => {
          const kind = fileKind(file.name, file.contentType);
          const size = formatBytes(file.size, locale);
          return (
            <ListRow
              key={file.id}
              icon={kind.icon}
              iconColor={kind.tint ?? colors.muted}
              title={file.name}
              description={
                file.origin === 'assistant' ? `${t.projects.files.savedByArtemis} · ${size}` : size
              }
              onPress={() => void open(file)}
              trailing={
                <Pressable
                  onPress={() =>
                    remove.mutate(file.id, { onError: () => notify(t.projects.files.removeFailed) })
                  }
                  disabled={remove.isPending}
                  accessibilityRole="button"
                  accessibilityLabel={t.projects.files.remove(file.name)}
                  hitSlop={8}
                >
                  <TrashIcon size={18} color={colors.muted} />
                </Pressable>
              }
            />
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  add: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  addText: { fontSize: 14, fontWeight: '500' },
  note: { fontSize: 14, paddingHorizontal: 12 },
});
