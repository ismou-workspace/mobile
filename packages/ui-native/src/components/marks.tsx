import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import { useMemo } from 'react';
import { Image, PixelRatio } from 'react-native';
import { SvgXml } from 'react-native-svg';
import {
  APP_MARKS,
  type AppMarkName,
  FILE_ICONS,
  type FileIconName,
  MARK_TILE,
  PALETTE,
} from '../theme/design-tokens';
import { radius, useTheme } from '../theme/theme';

export type { AppMarkName };

/** A white glyph (24px grid) on a rounded tile of a colour, as the design system draws its marks. */
function tile(color: string, glyph: string, scale: number): string {
  const inset = Math.round(((24 * (1 - scale)) / 2) * 1000) / 1000;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">',
    `<rect width="24" height="24" rx="${MARK_TILE.radius}" fill="${color}"/>`,
    scale === 1
      ? glyph
      : `<g transform="translate(${inset} ${inset}) scale(${scale})">${glyph}</g>`,
    '</svg>',
  ].join('');
}

/** An app's mark: its white glyph on a tile of its primary (Drive's folder, Calendar's page…). */
export function AppMark({ app, size = 40 }: { app: AppMarkName; size?: number }) {
  const mark = APP_MARKS[app];
  const xml = useMemo(
    () => tile(PALETTE[mark.primary].solid, mark.glyph, MARK_TILE.glyphScale),
    [mark],
  );
  return <SvgXml xml={xml} width={size} height={size} accessibilityLabel={mark.title} />;
}

/** What a file holds, as far as its look goes (the web's `fileCategoryOf`). */
export type FileCategory = FileIconName;

const EXTENSIONS: Readonly<Record<string, FileCategory>> = {
  zip: 'archive',
  rar: 'archive',
  '7z': 'archive',
  tar: 'archive',
  gz: 'archive',
  xls: 'spreadsheet',
  xlsx: 'spreadsheet',
  ods: 'spreadsheet',
  csv: 'spreadsheet',
  ppt: 'presentation',
  pptx: 'presentation',
  odp: 'presentation',
  key: 'presentation',
  doc: 'document',
  docx: 'document',
  odt: 'document',
  rtf: 'document',
  pages: 'document',
  md: 'text',
  txt: 'text',
  log: 'text',
  js: 'code',
  jsx: 'code',
  ts: 'code',
  tsx: 'code',
  json: 'code',
  html: 'code',
  css: 'code',
  py: 'code',
  java: 'code',
  c: 'code',
  cpp: 'code',
  cs: 'code',
  go: 'code',
  rs: 'code',
  rb: 'code',
  php: 'code',
  sh: 'code',
  sql: 'code',
  xml: 'code',
  yaml: 'code',
  yml: 'code',
};

/** A file's category, from its declared type first, its name's extension otherwise. */
export function fileCategoryOf(contentType: string | null | undefined, name = ''): FileCategory {
  const type = (contentType ?? '').toLowerCase();
  if (type === 'application/pdf') return 'pdf';
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  if (extension === 'pdf') return 'pdf';
  const byExtension = EXTENSIONS[extension];
  if (byExtension) return byExtension;
  if (type.startsWith('text/')) return 'text';
  return 'other';
}

/** A file's icon (a white glyph on a tile of its kind's colour); a folder is Drive's own mark. */
export function FileTypeIcon({
  contentType,
  name,
  folder = false,
  size = 40,
}: {
  contentType?: string | null;
  name?: string;
  folder?: boolean;
  size?: number;
}) {
  const category = folder ? null : fileCategoryOf(contentType, name);
  const xml = useMemo(() => {
    if (category === null) return null;
    const icon = FILE_ICONS[category];
    return tile(icon.color, icon.glyph, 1);
  }, [category]);
  if (xml === null) return <AppMark app="drive" size={size} />;
  return <SvgXml xml={xml} width={size} height={size} />;
}

/** The core's PNG of an account's avatar, photo or generated face (`accountAvatarImage`). */
export function avatarImageUrl(account: IsmouAccount, size: number) {
  const pixels = Math.min(
    512,
    Math.max(16, Math.round(PixelRatio.getPixelSizeForLayoutSize(size))),
  );
  return new URL(
    `/api/accounts/${encodeURIComponent(account.accountId)}/avatar.png?size=${pixels}`,
    account.server,
  ).toString();
}

/** The account's avatar, as the core draws it everywhere. */
export function AccountAvatar({ account, size = 40 }: { account: IsmouAccount; size?: number }) {
  const { ink } = useTheme();
  return (
    <Image
      accessibilityIgnoresInvertColors
      accessibilityLabel={account.displayName}
      source={{ uri: avatarImageUrl(account, size) }}
      style={{ width: size, height: size, borderRadius: radius.pill, backgroundColor: ink.muted }}
    />
  );
}
