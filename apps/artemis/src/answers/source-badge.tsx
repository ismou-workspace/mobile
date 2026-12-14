import type { Source } from '@ismou-workspace/artemis-contracts';
import { faviconUrl } from '@ismou-workspace/artemis-contracts/client';
import { Text, useColors } from '@ismou-workspace/mobile-ui';
import { GlobeIcon } from 'phosphor-react-native';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { AppPicture } from './app-picture';

/** A page's site, without its `www.`. */
function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** A page the answer cites or read: a small pill, the site's icon and its title, opening it. */
export function SourceBadge({ source }: { source: Source }) {
  const colors = useColors();
  const icon = faviconUrl(source.url);
  const label = source.title || domainOf(source.url);
  return (
    <Pressable
      onPress={() => void Linking.openURL(source.url)}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.badge,
        { borderColor: colors.border, backgroundColor: colors.surface },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.icon, { backgroundColor: colors.surfaceStrong }]}>
        {icon ? (
          <AppPicture url={icon} style={styles.icon} />
        ) : (
          <GlobeIcon size={12} color={colors.muted} />
        )}
      </View>
      <Text numberOfLines={1} style={[styles.label, { color: colors.muted }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingLeft: 4,
    paddingRight: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 220,
  },
  pressed: { opacity: 0.6 },
  icon: {
    width: 14,
    height: 14,
    borderRadius: 3,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 12 },
});
