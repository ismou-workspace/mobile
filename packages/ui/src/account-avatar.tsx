import { AVATAR_IMAGE_SIZE, CORE_API_PATHS, fillPath } from '@ismou-workspace/contracts';
import { Image, PixelRatio } from 'react-native';
import { useColors } from './theme';

/**
 * An account's avatar, its photo or its generated face, as the core draws it for the Android apps
 * (`CORE_API_PATHS.accountAvatarImage`: a PNG anyone may read), sharp at the screen's density.
 */
export function AccountAvatar({
  coreUrl,
  accountId,
  size = 40,
}: {
  /** The account's core (`coreUrl` of the app session). */
  coreUrl: string;
  accountId: string;
  size?: number;
}) {
  const colors = useColors();
  const pixels = Math.min(
    AVATAR_IMAGE_SIZE.max,
    Math.max(AVATAR_IMAGE_SIZE.min, PixelRatio.getPixelSizeForLayoutSize(size)),
  );
  const path = fillPath(CORE_API_PATHS.accountAvatarImage, { accountId });
  const uri = `${coreUrl.replace(/\/+$/, '')}${path}?size=${pixels}`;
  return (
    <Image
      source={{ uri }}
      accessibilityIgnoresInvertColors
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.surface,
      }}
    />
  );
}
