import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import { Image, PixelRatio } from 'react-native';
import { usePalette } from './theme';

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
  const palette = usePalette();
  return (
    <Image
      accessibilityIgnoresInvertColors
      source={{ uri: avatarImageUrl(account, size) }}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: palette.surface,
      }}
    />
  );
}
