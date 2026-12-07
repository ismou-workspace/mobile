import { useId, useState } from 'react';
import {
  Image,
  type ImageSourcePropType,
  type LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Svg, { Defs, Stop as GradientStop, LinearGradient, Path, Rect } from 'react-native-svg';
import { Image as ImageIcon, Star, TrendDown, TrendUp } from '../icons';
import { Skeleton } from '../layout/rows';
import { radius, space, useTheme } from '../theme/theme';
import { Text } from './text';

export type Picture = {
  key: string;
  /** Its source: the app's address of it, with the headers it needs. */
  source: ImageSourcePropType;
  /** What it shows, or the page it comes from. */
  title?: string;
  onPress?: () => void;
};

/** A tile's side on a phone; its width follows its aspect ratio. */
const TILE_HEIGHT = 148;

/** Pictures of one subject, side by side, scrolled sideways; placeholders while they come. */
export function PictureStrip({
  pictures,
  aspectRatio,
  loading = 0,
}: {
  pictures: readonly Picture[];
  /** Width over height. */
  aspectRatio: number;
  /** How many placeholders to show while the pictures are found. */
  loading?: number;
}) {
  const { ink } = useTheme();
  const width = TILE_HEIGHT * aspectRatio;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
    >
      {pictures.map((picture) => (
        <Pressable
          key={picture.key}
          accessibilityRole={picture.onPress ? 'link' : 'image'}
          accessibilityLabel={picture.title}
          disabled={!picture.onPress}
          onPress={picture.onPress}
          style={[styles.tile, { width, backgroundColor: ink.muted }]}
        >
          <Image source={picture.source} style={StyleSheet.absoluteFill} resizeMode="cover" />
        </Pressable>
      ))}
      {Array.from({ length: loading }, (_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: placeholders, all alike.
        <Skeleton key={`loading-${index}`} width={width} height={TILE_HEIGHT} round={radius.lg} />
      ))}
    </ScrollView>
  );
}

export type Product = {
  key: string;
  name: string;
  price?: string;
  /** Out of 5. */
  rating?: number;
  description?: string;
  picture?: ImageSourcePropType;
  /** The picture is being found. */
  pictureLoading?: boolean;
  onPress?: () => void;
};

/** Products to compare or buy: cards side by side, each with its picture, price and rating. */
export function ProductCards({ products }: { products: readonly Product[] }) {
  const theme = useTheme();
  const { ink } = theme;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.strip}
    >
      {products.map((product) => (
        <Pressable
          key={product.key}
          accessibilityRole={product.onPress ? 'link' : undefined}
          disabled={!product.onPress}
          onPress={product.onPress}
          style={({ pressed }) => [
            styles.product,
            { backgroundColor: pressed ? ink.accent : ink.card, borderColor: ink.border },
          ]}
        >
          <View style={[styles.productPicture, { backgroundColor: ink.muted }]}>
            {product.picture ? (
              <Image
                source={product.picture}
                style={StyleSheet.absoluteFill}
                resizeMode="contain"
              />
            ) : product.pictureLoading ? (
              <Skeleton width="100%" height={120} round={0} />
            ) : (
              <ImageIcon size={28} color={ink.mutedForeground} />
            )}
          </View>
          <View style={styles.productText}>
            <Text variant="smallLabel" numberOfLines={2}>
              {product.name}
            </Text>
            {product.price || product.rating !== undefined ? (
              <View style={styles.productMeta}>
                {product.price ? <Text variant="smallLabel">{product.price}</Text> : null}
                {product.rating !== undefined ? (
                  <View style={styles.rating}>
                    <Star size={12} color={theme.tone('warning').solid} weight="fill" />
                    <Text variant="caption" tone="muted">
                      {product.rating.toFixed(1)}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            {product.description ? (
              <Text variant="caption" tone="muted" numberOfLines={3}>
                {product.description}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export type DescriptionRow = { label: string; value: string; emphasis?: boolean };

/** The properties of one thing: its name, then a label and its value on each line. */
export function SpecSheet({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle?: string;
  rows: readonly DescriptionRow[];
}) {
  const { ink, primary } = useTheme();
  return (
    <View style={[styles.sheet, { backgroundColor: ink.card, borderColor: ink.border }]}>
      <View style={styles.sheetHeader}>
        <Text variant="label">{title}</Text>
        {subtitle ? (
          <Text variant="small" tone="muted">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rows.map((row, index) => (
        <View
          // biome-ignore lint/suspicious/noArrayIndexKey: two rows may share a label.
          key={`${row.label}-${index}`}
          style={[
            styles.sheetRow,
            { borderColor: ink.border },
            row.emphasis && { backgroundColor: primary.soft },
          ]}
        >
          <View style={styles.sheetLabel}>
            <Text variant="small" tone="muted">
              {row.label}
            </Text>
          </View>
          <View style={styles.sheetValue}>
            <Text variant={row.emphasis ? 'smallLabel' : 'small'} selectable>
              {row.value}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export type TrendChartProps = {
  label: string;
  /** The figure as it should read ("€1,240"). */
  value: string;
  /** How it moved ("+12%"). */
  delta?: string;
  trend?: 'up' | 'down' | 'flat';
  /** Whether going up is good news (the delta's tone); true by default. */
  upIsGood?: boolean;
  points: readonly number[];
  labels?: readonly string[];
  variant?: 'area' | 'bars';
};

const CHART_HEIGHT = 96;

/** A figure and how it moved over time: its value, its change, and its line or bars. */
export function TrendChart({
  label,
  value,
  delta,
  trend,
  upIsGood = true,
  points,
  labels,
  variant = 'area',
}: TrendChartProps) {
  const theme = useTheme();
  const { ink, primary } = theme;
  const [width, setWidth] = useState(0);
  // One gradient per chart: ids are the document's, shared by every chart drawn.
  const gradient = `trend-${useId().replace(/[^\w-]/g, '')}`;
  const good = trend === 'flat' || trend === undefined ? undefined : (trend === 'up') === upIsGood;
  const deltaTone = good === undefined ? 'muted' : good ? 'success' : 'danger';
  const TrendIcon = trend === 'down' ? TrendDown : TrendUp;

  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const y = (point: number) => CHART_HEIGHT - 4 - ((point - min) / span) * (CHART_HEIGHT - 8);
  const step = points.length > 1 ? width / (points.length - 1) : width;
  const line = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${index * step} ${y(point)}`)
    .join(' ');
  const area = `${line} L${width} ${CHART_HEIGHT} L0 ${CHART_HEIGHT} Z`;
  const barWidth = Math.max(2, width / points.length - 3);

  return (
    <View
      style={[styles.sheet, styles.chart, { backgroundColor: ink.card, borderColor: ink.border }]}
    >
      <View style={styles.chartHeader}>
        <Text variant="small" tone="muted">
          {label}
        </Text>
        <View style={styles.chartFigure}>
          <Text variant="title">{value}</Text>
          {delta ? (
            <View style={styles.rating}>
              {trend && trend !== 'flat' ? (
                <TrendIcon size={14} color={theme.tone(good ? 'success' : 'danger').solid} />
              ) : null}
              <Text variant="smallLabel" tone={deltaTone}>
                {delta}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <View onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={CHART_HEIGHT}>
            <Defs>
              <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <GradientStop offset="0" stopColor={primary.solid} stopOpacity={0.25} />
                <GradientStop offset="1" stopColor={primary.solid} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            {variant === 'bars' ? (
              points.map((point, index) => (
                <Rect
                  // biome-ignore lint/suspicious/noArrayIndexKey: a chart's points are its places.
                  key={index}
                  x={index * (width / points.length) + 1.5}
                  y={y(point)}
                  width={barWidth}
                  height={CHART_HEIGHT - y(point)}
                  rx={2}
                  fill={primary.solid}
                />
              ))
            ) : (
              <>
                <Path d={area} fill={`url(#${gradient})`} />
                <Path d={line} stroke={primary.solid} strokeWidth={2} fill="none" />
              </>
            )}
          </Svg>
        ) : (
          <View style={{ height: CHART_HEIGHT }} />
        )}
      </View>
      {labels && labels.length > 1 ? (
        <View style={styles.chartLabels}>
          <Text variant="caption" tone="muted">
            {labels[0]}
          </Text>
          <Text variant="caption" tone="muted">
            {labels.at(-1)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { gap: space.sm },
  tile: { height: TILE_HEIGHT, borderRadius: radius.lg, overflow: 'hidden' },
  product: {
    width: 176,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  productPicture: { height: 120, alignItems: 'center', justifyContent: 'center' },
  productText: { padding: 12, gap: space.xs },
  productMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  sheet: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  sheetHeader: { padding: space.md, gap: 2 },
  sheetRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  sheetLabel: { flex: 2 },
  sheetValue: { flex: 3 },
  chart: { padding: space.md, gap: 12 },
  chartHeader: { gap: 2 },
  chartFigure: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  chartLabels: { flexDirection: 'row', justifyContent: 'space-between' },
});
