import type { ConversationFile } from '@ismou-workspace/artemis-contracts';
import { fileContentUrl } from '@ismou-workspace/artemis-contracts/client';
import { useNativePlatform } from '@ismou-workspace/mobile-platform';
import { FileCard, openImageViewer, radii, useToast } from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { openAppFile } from '@/files/open-app-file';
import { useMessages } from '@/translations';
import { AppPicture, useSessionHeaders } from './image-answer';

/** A picture is drawn at its own shape, as wide as the answer, never taller than this. */
const MAX_PICTURE_HEIGHT = 384;

/**
 * A file of a conversation: a picture as itself (opening full screen, where it can be saved), any
 * other as a card that downloads it and hands it to the phone's apps.
 */
export function AnswerFile({
  file,
}: {
  file: Pick<ConversationFile, 'id' | 'name' | 'contentType'>;
}) {
  const { transport } = useNativePlatform();
  const headers = useSessionHeaders();
  const toast = useToast();
  const t = useMessages().answer;
  const [busy, setBusy] = useState(false);
  const [ratio, setRatio] = useState(4 / 3);
  const url = fileContentUrl(file.id);

  const open = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await openAppFile(transport, { url, name: file.name, contentType: file.contentType });
    } catch {
      toast({ message: t.fileUnavailable });
    } finally {
      setBusy(false);
    }
  };

  if (!file.contentType.startsWith('image/')) {
    return (
      <FileCard
        name={file.name}
        contentType={file.contentType}
        busy={busy}
        onPress={() => void open()}
      />
    );
  }
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={file.name}
      disabled={!headers}
      onPress={() => openImageViewer([{ source: { uri: url, headers }, title: file.name }])}
      onLongPress={() => void open()}
    >
      <AppPicture
        url={url}
        label={file.name}
        style={[styles.picture, { aspectRatio: ratio, maxHeight: MAX_PICTURE_HEIGHT }]}
        onLoad={({ width, height }) => height > 0 && setRatio(width / height)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({ picture: { width: '100%', borderRadius: radii.image } });
