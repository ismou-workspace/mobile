import { kindIconSvg, kindOf } from '@ismou-workspace/ui/brand/kind-icons';
import { DownloadSimpleIcon, EyeIcon } from 'phosphor-react-native';
import {
  ActivityIndicator,
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Text } from './text';
import { colors, radii } from './tokens';

/** A file name's extension, lowercase ("pdf"); empty without one. */
export function extensionOf(name: string): string {
  return /\.([A-Za-z0-9]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
}

/**
 * A file as a card: a thumbnail for a picture or its kind's drawing, its name and type, and what
 * a tap does. `busy` while it is fetched.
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
  /** What TalkBack says of the card ("Open report.pdf"). */
  label?: string;
}) {
  const ActionIcon = contentType?.startsWith('image/') ? EyeIcon : DownloadSimpleIcon;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label ?? name}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {thumbnail ? (
        <Image source={thumbnail} style={styles.tile} resizeMode="cover" />
      ) : (
        <View style={styles.tile}>
          <SvgXml xml={kindIconSvg(kindOf(contentType, name), 44)} width={44} height={44} />
        </View>
      )}
      <View style={styles.texts}>
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        <Text variant="small" numberOfLines={1}>
          {extensionOf(name).toUpperCase() || contentType}
        </Text>
      </View>
      {busy ? (
        <ActivityIndicator size="small" color={colors.grey} />
      ) : onPress ? (
        <ActionIcon size={20} color={colors.ink} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    maxWidth: 300,
    minHeight: 60,
    padding: 8,
    paddingRight: 16,
    borderRadius: radii.inner,
    backgroundColor: colors.mist,
  },
  pressed: { opacity: 0.7 },
  tile: { width: 44, height: 44, borderRadius: radii.image },
  texts: { flexShrink: 1 },
  name: { fontWeight: '500' },
});
