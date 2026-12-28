import { AVATAR_IMAGE_SIZE, CORE_API_PATHS, fillPath, type Tint } from '@ismou-workspace/contracts';
import { faceSvg } from '@ismou-workspace/ui/face';
import { useMemo, useState } from 'react';
import { Image, PixelRatio, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { colors } from './tokens';

/**
 * An account's avatar, its photo or its generated face, as the core draws it for the Android apps
 * (a PNG anyone may read), sharp at the screen's density.
 */
export function accountAvatarUri(coreUrl: string, accountId: string, size = 44): string {
  const pixels = Math.min(
    AVATAR_IMAGE_SIZE.max,
    Math.max(AVATAR_IMAGE_SIZE.min, PixelRatio.getPixelSizeForLayoutSize(size)),
  );
  const path = fillPath(CORE_API_PATHS.accountAvatarImage, { accountId });
  return `${coreUrl.replace(/\/+$/, '')}${path}?size=${pixels}`;
}

/** A person's round photo, or the face drawn from their name. Never letters. */
export function Avatar({
  name,
  uri,
  headers,
  seed,
  tint,
  size = 44,
  labelled = false,
}: {
  name: string;
  uri?: string;
  /** What the photo's address needs to be read. */
  headers?: Record<string, string>;
  /** The face's seed, when it isn't the name. */
  seed?: string;
  tint?: Tint;
  size?: number;
  /** Named for TalkBack; decorative by default, the name being written beside it. */
  labelled?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const face = useMemo(() => faceSvg(seed ?? name, { tint, size }), [seed, name, tint, size]);
  const round = { width: size, height: size, borderRadius: size / 2 };
  return (
    <View
      style={[styles.box, round]}
      accessible={labelled}
      accessibilityRole="image"
      accessibilityLabel={labelled ? name : undefined}
    >
      {uri && failed !== uri ? (
        <Image
          source={{ uri, headers }}
          onError={() => setFailed(uri)}
          accessibilityIgnoresInvertColors
          style={round}
        />
      ) : (
        <SvgXml xml={face} width={size} height={size} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden', backgroundColor: colors.mist } });
