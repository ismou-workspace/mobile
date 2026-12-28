import type { Source } from '@ismou-workspace/artemis-contracts';
import { faviconUrl } from '@ismou-workspace/artemis-contracts/client';
import { colors, radii, Text } from '@ismou-workspace/mobile-ui';
import { GlobeIcon } from 'phosphor-react-native';
import { Linking, Pressable, StyleSheet } from 'react-native';
import { AppPicture } from './image-answer';

const domainOf = (url: string) => URL.parse(url)?.hostname.replace(/^www\./, '') ?? url;

/** A page an answer found or cites, at the end of its sentence: the site's icon and its name. */
export function SourceChip({ source }: { source: Source }) {
  const icon = faviconUrl(source.url);
  const label = source.title || domainOf(source.url);
  return (
    <Pressable
      onPress={() => void Linking.openURL(source.url)}
      accessibilityRole="link"
      accessibilityLabel={label}
      style={styles.chip}
    >
      {icon ? (
        <AppPicture url={icon} style={styles.icon} />
      ) : (
        <GlobeIcon size={12} color={colors.grey} />
      )}
      <Text variant="small" numberOfLines={1} style={styles.label}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.mist,
    maxWidth: 220,
  },
  icon: { width: 12, height: 12, borderRadius: 6 },
  label: { flexShrink: 1 },
});
