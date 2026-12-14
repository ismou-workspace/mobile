import type { ConversationFile } from '@ismou-workspace/artemis-contracts';
import { fileContentUrl } from '@ismou-workspace/artemis-contracts/client';
import { useAppImage, useNativePlatform } from '@ismou-workspace/mobile-platform';
import { FileCard, notify, openImageViewer, useColors } from '@ismou-workspace/mobile-ui';
import { DownloadSimpleIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { openAppFile } from '@/files/open-app-file';
import { useMessages } from '@/translations';
import { AppPicture, useSessionHeaders } from './app-picture';

/** A picture is drawn at its own shape, as wide as the answer, never taller than this. */
const MAX_PICTURE_HEIGHT = 384;

/** Downloads a file of the answer and hands it to the phone's apps; `busy` meanwhile. */
function useOpenFile(file: ConversationFile) {
  const { transport } = useNativePlatform();
  const t = useMessages().answer;
  const [busy, setBusy] = useState(false);
  const open = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await openAppFile(transport, {
        url: fileContentUrl(file.id),
        name: file.name,
        contentType: file.contentType,
      });
    } catch {
      notify(t.fileUnavailable);
    } finally {
      setBusy(false);
    }
  };
  return { busy, open };
}

/**
 * A file the answer made: a picture as itself (opening full screen, a button in its corner to
 * download it), any other as a card that downloads it.
 */
export function AnswerFile({
  file,
  onLongPress,
}: {
  file: ConversationFile;
  onLongPress?: () => void;
}) {
  if (file.contentType.startsWith('image/')) {
    return <AnswerPicture file={file} onLongPress={onLongPress} />;
  }
  return <AnswerFileCard file={file} onLongPress={onLongPress} />;
}

/**
 * A file the answer made, as a card: a picture's opens full screen (its thumbnail on the card),
 * any other's downloads it.
 */
export function AnswerFileCard({
  file,
  onLongPress,
}: {
  file: ConversationFile;
  onLongPress?: () => void;
}) {
  const t = useMessages().answer;
  const { busy, open } = useOpenFile(file);
  const url = fileContentUrl(file.id);
  const picture = file.contentType.startsWith('image/');
  const thumbnail = useAppImage(picture ? url : undefined);
  return (
    <FileCard
      name={file.name}
      contentType={file.contentType}
      thumbnail={thumbnail}
      busy={busy}
      onPress={
        picture && thumbnail
          ? () => openImageViewer([{ source: thumbnail, title: file.name }])
          : () => void open()
      }
      onLongPress={onLongPress}
      label={picture ? t.openFile(file.name) : t.downloadFile(file.name)}
    />
  );
}

function AnswerPicture({
  file,
  onLongPress,
}: {
  file: ConversationFile;
  onLongPress?: () => void;
}) {
  const colors = useColors();
  const t = useMessages().answer;
  const headers = useSessionHeaders();
  const { busy, open } = useOpenFile(file);
  const [ratio, setRatio] = useState(1);
  const url = fileContentUrl(file.id);

  return (
    <View
      style={[
        styles.frame,
        {
          aspectRatio: ratio,
          maxWidth: MAX_PICTURE_HEIGHT * ratio,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Pressable
        onPress={() => openImageViewer([{ source: { uri: url, headers }, title: file.name }])}
        onLongPress={onLongPress}
        disabled={!headers}
        accessibilityRole="imagebutton"
        accessibilityLabel={t.openFile(file.name)}
        style={StyleSheet.absoluteFill}
      >
        <AppPicture
          url={url}
          style={StyleSheet.absoluteFill}
          label={file.name}
          onLoad={({ width, height }) => {
            if (width > 0 && height > 0) setRatio(width / height);
          }}
        />
      </Pressable>
      <Pressable
        onPress={() => void open()}
        accessibilityRole="button"
        accessibilityLabel={t.downloadFile(file.name)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.download,
          { backgroundColor: `${colors.background}CC` },
          pressed && styles.pressed,
        ]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={colors.text} />
        ) : (
          <DownloadSimpleIcon size={16} color={colors.text} />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignSelf: 'flex-start',
    width: '100%',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  download: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
});
