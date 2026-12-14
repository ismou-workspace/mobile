import {
  type ImageAspectRatio,
  type ImageGroupBlock,
  ImageGroupBlockSchema,
  type ImageResult,
  MAX_IMAGE_RESULTS,
  type ProductGroupBlock,
  ProductGroupBlockSchema,
  type SpecSheetBlock,
  SpecSheetBlockSchema,
  TrendChartBlockSchema,
  VISUAL_LANGUAGES,
} from '@ismou-workspace/artemis-contracts';
import {
  pictureUrl,
  useImageSearches,
  useProductLookup,
} from '@ismou-workspace/artemis-contracts/client';
import { HorizontalRow, openImageViewer, Text, useColors } from '@ismou-workspace/mobile-ui';
import { TrendChart } from '@ismou-workspace/mobile-ui/charts';
import { Diagram } from '@ismou-workspace/mobile-ui/diagram';
import { HighlightedCode, type MarkdownBlock } from '@ismou-workspace/mobile-ui/markdown';
import { ShoppingBagIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import type { z } from 'zod';
import { useMessages } from '@/translations';
import { AppPicture, useSessionHeaders } from './app-picture';

/** The width of a tile in a row of pictures or products. */
const TILE_WIDTH = 150;

/** Each shape of tiles, as a width over a height. */
const RATIOS: Record<ImageAspectRatio, number> = { '1:1': 1, '5:4': 5 / 4, '16:9': 16 / 9 };

/** A visual still arriving, or loading: its place kept so the answer doesn't jump. */
function VisualPlaceholder({ height, label }: { height: number; label?: string }) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.card,
        styles.center,
        { height, borderColor: colors.border, backgroundColor: colors.surface },
      ]}
      accessibilityLabel={label}
    >
      <ActivityIndicator color={colors.muted} />
    </View>
  );
}

/** How far a picture's shape is from the tiles': one of unknown size comes last. */
function misfit({ width, height }: ImageResult, ratio: number): number {
  return width && height ? Math.abs(Math.log(width / height / ratio)) : Number.POSITIVE_INFINITY;
}

/**
 * The pictures a group shows, as the web picks them: for each query, the `perQuery` that best fit
 * the tiles' shape; then the first of each query in turn, the second of each… A picture two
 * queries found shows once.
 */
function picturesOf(
  found: readonly (readonly ImageResult[])[],
  perQuery: number,
  aspectRatio: ImageAspectRatio,
): ImageResult[] {
  const ratio = RATIOS[aspectRatio];
  const chosen = found.map((images) =>
    [...images].sort((a, b) => misfit(a, ratio) - misfit(b, ratio)).slice(0, perQuery),
  );
  const pictures = new Map<string, ImageResult>();
  for (let rank = 0; rank < perQuery; rank++) {
    for (const images of chosen) {
      const image = images[rank];
      if (image && !pictures.has(image.pictureId)) pictures.set(image.pictureId, image);
    }
  }
  return [...pictures.values()];
}

/** A site's name, from a page's address. */
function siteOf(pageUrl: string): string | undefined {
  try {
    return new URL(pageUrl).hostname.replace(/^www\./, '');
  } catch {
    return undefined;
  }
}

/** Pictures of one subject found on the web, in a row scrolling sideways: each opens full screen. */
function ImageGroupView({
  block,
  onLongPress,
}: {
  block: ImageGroupBlock;
  onLongPress?: () => void;
}) {
  const t = useMessages().visuals;
  const headers = useSessionHeaders();
  const searches = useImageSearches(block.queries, MAX_IMAGE_RESULTS);
  const tileHeight = TILE_WIDTH / RATIOS[block.aspectRatio];

  if (searches.some((search) => search.isPending)) {
    return <VisualPlaceholder height={tileHeight + 16} label={t.loadingImages} />;
  }
  const images = picturesOf(
    searches.map((search) => search.data ?? []),
    block.perQuery,
    block.aspectRatio,
  );
  // Pictures garnish the answer: none found, none shown.
  if (images.length === 0) return null;
  const pictures = images.map((image) => ({
    source: { uri: pictureUrl(image.pictureId), headers },
    title: image.title,
    caption: siteOf(image.pageUrl),
    pageUrl: image.pageUrl,
  }));

  return (
    <HorizontalRow gap={8} onLongPress={onLongPress}>
      {images.map((image, index) => (
        <Pressable
          key={image.pictureId}
          accessibilityRole="imagebutton"
          accessibilityLabel={image.title}
          disabled={!headers}
          onPress={() => openImageViewer(pictures, index)}
          onLongPress={onLongPress}
        >
          <AppPicture
            url={pictureUrl(image.thumbnailId)}
            label={image.title}
            style={[styles.tile, { height: tileHeight }]}
          />
        </Pressable>
      ))}
    </HorizontalRow>
  );
}

type Product = ProductGroupBlock['products'][number];

/** A product: its picture (found from its page or its name), its name and facts, opening its page. */
function ProductTile({ product, onLongPress }: { product: Product; onLongPress?: () => void }) {
  const colors = useColors();
  const t = useMessages().visuals;
  const lookup = useProductLookup(product.name, product.link);
  const link = product.link ?? lookup.data?.link ?? undefined;
  const pictureId = lookup.data?.pictureId;
  const facts = [
    product.price,
    product.rating === undefined ? undefined : t.rating(product.rating),
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole={link ? 'link' : undefined}
      accessibilityLabel={product.name}
      onPress={link ? () => void Linking.openURL(link) : undefined}
      onLongPress={onLongPress}
      style={styles.product}
    >
      {pictureId ? (
        <AppPicture
          url={pictureUrl(pictureId)}
          fit="contain"
          label={product.name}
          style={[styles.tile, styles.productPicture]}
        />
      ) : (
        <View
          style={[
            styles.tile,
            styles.productPicture,
            styles.center,
            { backgroundColor: colors.surface },
          ]}
        >
          {lookup.isPending ? (
            <ActivityIndicator color={colors.muted} />
          ) : (
            <ShoppingBagIcon size={24} color={colors.muted} />
          )}
        </View>
      )}
      <Text numberOfLines={2} style={styles.productName}>
        {product.name}
      </Text>
      {facts.length > 0 ? (
        <Text numberOfLines={1} style={[styles.productFacts, { color: colors.muted }]}>
          {facts.join(' · ')}
        </Text>
      ) : null}
      {product.description ? (
        <Text numberOfLines={3} style={[styles.productFacts, { color: colors.muted }]}>
          {product.description}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** Products to compare or buy, in a row scrolling sideways. */
function ProductGroupView({
  block,
  onLongPress,
}: {
  block: ProductGroupBlock;
  onLongPress?: () => void;
}) {
  return (
    <HorizontalRow gap={8} onLongPress={onLongPress}>
      {block.products.map((product) => (
        <ProductTile
          key={`${product.name}\n${product.link ?? ''}`}
          product={product}
          onLongPress={onLongPress}
        />
      ))}
    </HorizontalRow>
  );
}

/** The properties of one thing: its name, then a label and its value on each line. */
function SpecSheetView({ block }: { block: SpecSheetBlock }) {
  const colors = useColors();
  return (
    <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <Text style={styles.specTitle}>{block.title}</Text>
      {block.subtitle ? (
        <Text style={[styles.specSubtitle, { color: colors.muted }]}>{block.subtitle}</Text>
      ) : null}
      <View style={styles.specRows}>
        {block.rows.map((row, index) => (
          <View
            // Labels may repeat (two "Port" lines): their place tells them apart.
            key={index}
            style={[styles.specRow, { borderTopColor: colors.border }]}
          >
            <Text style={[styles.specLabel, { color: colors.muted }]}>{row.label}</Text>
            <Text style={[styles.specValue, row.emphasis && styles.specEmphasis]}>{row.value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** The block's JSON, if it has the shape `schema` says. */
function parseBlock<Schema extends z.ZodType>(
  schema: Schema,
  code: string,
): z.output<Schema> | undefined {
  try {
    const parsed = schema.safeParse(JSON.parse(code));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Draws a visual written as JSON: a placeholder while it arrives, the visual once whole, its
 * source when it has another shape.
 */
function jsonBlock<Schema extends z.ZodType>(
  schema: Schema,
  render: (block: z.output<Schema>) => ReactNode,
) {
  return ({ code, complete }: MarkdownBlock) => {
    if (!complete) return <VisualPlaceholder height={128} />;
    const block = parseBlock(schema, code);
    return block === undefined ? <HighlightedCode code={code} language="json" /> : render(block);
  };
}

export type VisualBlocks = Readonly<Record<string, (block: MarkdownBlock) => ReactNode>>;

/** The visuals an answer draws, by the language of their fenced block. */
export function visualBlocks(onLongPress?: () => void): VisualBlocks {
  return {
    [VISUAL_LANGUAGES.images]: jsonBlock(ImageGroupBlockSchema, (block) => (
      <ImageGroupView block={block} onLongPress={onLongPress} />
    )),
    [VISUAL_LANGUAGES.products]: jsonBlock(ProductGroupBlockSchema, (block) => (
      <ProductGroupView block={block} onLongPress={onLongPress} />
    )),
    [VISUAL_LANGUAGES.specs]: jsonBlock(SpecSheetBlockSchema, (block) => (
      <SpecSheetView block={block} />
    )),
    [VISUAL_LANGUAGES.chart]: jsonBlock(TrendChartBlockSchema, (block) => (
      <TrendChart {...block} />
    )),
    [VISUAL_LANGUAGES.diagram]: ({ code, complete }) => (
      <Diagram source={code} pending={!complete} />
    ),
  };
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 14, gap: 6 },
  center: { alignItems: 'center', justifyContent: 'center' },
  tile: { width: TILE_WIDTH, borderRadius: 12 },
  product: { width: TILE_WIDTH, gap: 6 },
  productPicture: { height: TILE_WIDTH, backgroundColor: '#ffffff' },
  productName: { fontSize: 12, fontWeight: '500' },
  productFacts: { fontSize: 12 },
  specTitle: { fontSize: 17, fontWeight: '700' },
  specSubtitle: { fontSize: 13 },
  specRows: { marginTop: 6 },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 6,
    borderTopWidth: 1,
  },
  specLabel: { fontSize: 14, flexShrink: 0 },
  specValue: { fontSize: 14, flexShrink: 1, textAlign: 'right' },
  specEmphasis: { fontWeight: '700' },
});
