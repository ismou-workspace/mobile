import {
  DownloadSimpleIcon,
  EyeIcon,
  FileCodeIcon,
  FileIcon,
  FileImageIcon,
  FileTextIcon,
  FileXlsIcon,
  FileZipIcon,
  MusicNoteIcon,
  PresentationIcon,
  VideoIcon,
} from 'phosphor-react-native';
import {
  ActivityIndicator,
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import type { Icon } from './action-sheet';
import { Text } from './text';
import { useColors } from './theme';

/** A kind of file: its icon, and its type's colour (none for text and unknown files). */
export interface FileKind {
  icon: Icon;
  tint?: string;
}

const KINDS = {
  image: { icon: FileImageIcon, tint: '#0ea5e9' },
  pdf: { icon: FileTextIcon, tint: '#ef4444' },
  doc: { icon: FileTextIcon, tint: '#3b82f6' },
  sheet: { icon: FileXlsIcon, tint: '#10b981' },
  slides: { icon: PresentationIcon, tint: '#f97316' },
  archive: { icon: FileZipIcon, tint: '#f59e0b' },
  code: { icon: FileCodeIcon, tint: '#8b5cf6' },
  audio: { icon: MusicNoteIcon, tint: '#ec4899' },
  video: { icon: VideoIcon, tint: '#f43f5e' },
  text: { icon: FileTextIcon },
  other: { icon: FileIcon },
} satisfies Record<string, FileKind>;

type KindName = keyof typeof KINDS;

const EXTENSIONS = new Map<string, KindName>();
const register = (kind: KindName, extensions: string) => {
  for (const extension of extensions.split(' ')) EXTENSIONS.set(extension, kind);
};
register('image', 'png jpg jpeg gif webp svg bmp ico heic avif tif tiff');
register('pdf', 'pdf');
register('doc', 'doc docx odt rtf pages');
register('sheet', 'xls xlsx xlsm ods csv tsv numbers');
register('slides', 'ppt pptx odp key');
register('archive', 'zip tar gz tgz bz2 xz 7z rar');
register(
  'code',
  'js mjs cjs jsx ts tsx py rb go rs java kt c h cpp hpp cs php sh bash ps1 sql html css scss json yaml yml toml xml ipynb',
);
register('audio', 'mp3 wav ogg m4a flac aac opus');
register('video', 'mp4 mov webm mkv avi');
register('text', 'txt md markdown log');

/** A file name's extension, lowercase ("pdf"); empty without one. */
export function extensionOf(name: string): string {
  return /\.([A-Za-z0-9]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
}

/** A file's kind: by its extension first (more precise than most media types), then its type. */
export function fileKind(name: string, contentType = ''): FileKind {
  const byExtension = EXTENSIONS.get(extensionOf(name));
  if (byExtension) return KINDS[byExtension];
  const type = contentType.toLowerCase();
  if (type.startsWith('image/')) return KINDS.image;
  if (type.startsWith('audio/')) return KINDS.audio;
  if (type.startsWith('video/')) return KINDS.video;
  if (type === 'application/pdf') return KINDS.pdf;
  if (type.startsWith('text/')) return KINDS.text;
  return KINDS.other;
}

/**
 * The card's shape, as the web's: an outer radius of 12, a 6 inset, and a tile whose radius is
 * the outer one less that inset, so the curves stay concentric.
 */
const CARD = { radius: 12, padding: 6, paddingRight: 10, gap: 10, tile: 36, tileRadius: 6 };

/**
 * A file as a card: a thumbnail for a picture or its type's tile, its name and type, and what a
 * tap does (see it, download it). `busy` while it is fetched.
 */
export function FileCard({
  name,
  contentType,
  thumbnail,
  busy = false,
  onPress,
  onLongPress,
  label,
}: {
  name: string;
  contentType?: string;
  thumbnail?: ImageSourcePropType;
  busy?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /** What a screen reader says of the card ("Open report.pdf"). */
  label?: string;
}) {
  const colors = useColors();
  const { icon: KindIcon, tint } = fileKind(name, contentType);
  const picture = (contentType ?? '').startsWith('image/');
  const ActionIcon = picture ? EyeIcon : DownloadSimpleIcon;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label ?? name}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      {thumbnail ? (
        <Image source={thumbnail} style={styles.tile} resizeMode="cover" />
      ) : (
        <View
          style={[
            styles.tile,
            styles.center,
            { backgroundColor: tint ? `${tint}26` : colors.border },
          ]}
        >
          <KindIcon size={18} color={tint ?? colors.muted} />
        </View>
      )}
      <View style={styles.texts}>
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text numberOfLines={1} style={[styles.type, { color: colors.muted }]}>
          {extensionOf(name).toUpperCase() || contentType}
        </Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={colors.muted} />
      ) : onPress ? (
        <ActionIcon size={16} color={colors.muted} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: CARD.gap,
    maxWidth: 288,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: CARD.radius,
    paddingVertical: CARD.padding,
    paddingLeft: CARD.padding,
    paddingRight: CARD.paddingRight,
  },
  pressed: { opacity: 0.7 },
  tile: { width: CARD.tile, height: CARD.tile, borderRadius: CARD.tileRadius },
  center: { alignItems: 'center', justifyContent: 'center' },
  texts: { flexShrink: 1, gap: 2 },
  name: { fontSize: 13, fontWeight: '500' },
  type: { fontSize: 11 },
});
