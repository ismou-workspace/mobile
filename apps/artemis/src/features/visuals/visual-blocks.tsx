import {
  type ImageAspectRatio,
  type ImageGroupBlock,
  ImageGroupBlockSchema,
  type ImageResult,
  MAX_IMAGE_RESULTS,
  type ProductGroupBlock,
  ProductGroupBlockSchema,
  SpecSheetBlockSchema,
  TrendChartBlockSchema,
  VISUAL_LANGUAGES,
} from '@ismou-workspace/artemis-contracts';
import { PictureStrip, ProductCards, SpecSheet, TrendChart } from '@ismou-workspace/mobile-ui';
import { useQueries } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';
import type { z } from 'zod';
import { useSourceOf } from '../../api/access';
import { lookUpProduct, picturePath, searchImages } from '../../api/artemis';

/** What the web gives stays as it is for a long while: Artemis keeps it a day at least. */
const VISUALS_STALE_TIME_MS = 60 * 60 * 1000;

/** Each shape of tiles, as a width over a height. */
const RATIOS: Record<ImageAspectRatio, number> = { '1:1': 1, '5:4': 5 / 4, '16:9': 16 / 9 };

const openPage = (url: string) => void Linking.openURL(url).catch(() => undefined);

/** How far a picture's shape is from the tiles': one of unknown size comes last. */
function misfit({ width, height }: ImageResult, ratio: number): number {
  return width && height ? Math.abs(Math.log(width / height / ratio)) : Number.POSITIVE_INFINITY;
}

/**
 * The pictures a group shows: for each query, the `perQuery` found that best fit the tiles' shape;
 * then the first of each query in turn, the second of each, and so on. A picture two queries found
 * shows once.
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

/** Pictures of one subject, found on the web, in one row: each opens its page. */
function ImageGroup({ block }: { block: ImageGroupBlock }) {
  const sourceOf = useSourceOf();
  // A search gives its most pictures at once: the group picks those that fit its tiles.
  const searches = useQueries({
    queries: block.queries.map((query) => ({
      queryKey: ['visuals', 'images', query, MAX_IMAGE_RESULTS],
      queryFn: () => searchImages(query, MAX_IMAGE_RESULTS),
      staleTime: VISUALS_STALE_TIME_MS,
      retry: false,
    })),
  });
  const ratio = RATIOS[block.aspectRatio];
  if (searches.some((search) => search.isPending)) {
    return (
      <PictureStrip
        pictures={[]}
        aspectRatio={ratio}
        loading={block.queries.length * block.perQuery}
      />
    );
  }
  const images = picturesOf(
    searches.map((search) => search.data ?? []),
    block.perQuery,
    block.aspectRatio,
  );
  // Pictures are a garnish of the answer: none found, none shown.
  if (images.length === 0) return null;
  return (
    <PictureStrip
      aspectRatio={ratio}
      pictures={images.flatMap((image) => {
        const source = sourceOf(picturePath(image.thumbnailId));
        return source
          ? [
              {
                key: image.pictureId,
                source,
                title: image.title,
                onPress: () => openPage(image.pageUrl),
              },
            ]
          : [];
      })}
    />
  );
}

type ProductEntry = ProductGroupBlock['products'][number];

/** Products to compare or buy, each with its picture, opening its page. */
function ProductGroup({ block }: { block: ProductGroupBlock }) {
  const sourceOf = useSourceOf();
  const lookups = useQueries({
    queries: block.products.map((product: ProductEntry) => ({
      queryKey: ['visuals', 'product', product.name, product.link ?? null],
      queryFn: () => lookUpProduct(product.name, product.link),
      staleTime: VISUALS_STALE_TIME_MS,
      retry: false,
    })),
  });
  return (
    <ProductCards
      products={block.products.map((product, index) => {
        const lookup = lookups[index];
        const link = product.link ?? lookup?.data?.link ?? undefined;
        const pictureId = lookup?.data?.pictureId ?? undefined;
        return {
          key: `${product.name}\n${product.link ?? ''}`,
          name: product.name,
          price: product.price,
          rating: product.rating,
          description: product.description,
          picture: pictureId ? sourceOf(picturePath(pictureId)) : undefined,
          pictureLoading: lookup?.isPending ?? false,
          onPress: link ? () => openPage(link) : undefined,
        };
      })}
    />
  );
}

/** The block's JSON, if it has the shape `schema` says: `undefined` until then (still written). */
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

function jsonBlock<Schema extends z.ZodType>(
  schema: Schema,
  render: (block: z.output<Schema>) => ReactNode,
) {
  return (code: string): ReactNode | undefined => {
    const block = parseBlock(schema, code);
    return block === undefined ? undefined : render(block);
  };
}

/**
 * The visuals an answer draws, by the language of their fenced block. Mermaid diagrams show as
 * their source: the phone draws no diagrams.
 */
export const VISUAL_BLOCKS: Readonly<Record<string, (code: string) => ReactNode | undefined>> = {
  [VISUAL_LANGUAGES.images]: jsonBlock(ImageGroupBlockSchema, (block) => (
    <ImageGroup block={block} />
  )),
  [VISUAL_LANGUAGES.products]: jsonBlock(ProductGroupBlockSchema, (block) => (
    <ProductGroup block={block} />
  )),
  [VISUAL_LANGUAGES.specs]: jsonBlock(SpecSheetBlockSchema, (block) => (
    <SpecSheet title={block.title} subtitle={block.subtitle} rows={block.rows} />
  )),
  [VISUAL_LANGUAGES.chart]: jsonBlock(TrendChartBlockSchema, ({ unit, value, ...chart }) => (
    <TrendChart {...chart} value={unit && !value.includes(unit) ? `${value} ${unit}` : value} />
  )),
};
