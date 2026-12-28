import type { EntityCardData } from '@ismou-workspace/artemis-contracts';
import { colors, ItemMark, radii, Text } from '@ismou-workspace/mobile-ui';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { useOpenWeb } from '@/web';
import { AppPicture, usePictureUrl } from './image-answer';

/** A thing an answer shows, opening where it lives on the web. */
export function EntityCardView({ data }: { data: EntityCardData }) {
  const t = useMessages().answer;
  const openWeb = useOpenWeb();
  const { card, url, state, providerName } = data;
  const image = usePictureUrl('image' in card ? card.image : undefined);
  const lost = state === 'gone' ? t.cardGone : state === 'no-access' ? t.cardNoAccess : undefined;
  const title = 'name' in card ? card.name : 'subject' in card ? card.subject : card.title;
  const detail =
    lost ??
    ('from' in card ? card.from : 'subtitle' in card ? card.subtitle : undefined) ??
    card.typeLabel;
  return (
    <Pressable
      onPress={url && !lost ? () => openWeb(url) : undefined}
      accessibilityRole={url && !lost ? 'link' : undefined}
      accessibilityLabel={`${title}, ${detail}, ${providerName}`}
      style={styles.card}
    >
      {image ? <AppPicture url={image} style={styles.image} /> : <ItemMark title={title} />}
      <View style={styles.text}>
        <Text numberOfLines={2} style={lost ? styles.lost : undefined}>
          {title}
        </Text>
        <Text variant="small" numberOfLines={2}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'stretch',
    padding: 12,
    borderRadius: radii.inner,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  image: { width: 44, height: 44, borderRadius: radii.image },
  text: { flex: 1 },
  lost: { color: colors.grey },
});
