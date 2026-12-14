import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { Text } from '../text';
import { useColors } from '../theme';

export type Trend = 'up' | 'down' | 'flat';

export interface TrendChartProps {
  /** What is measured ("Brent oil"). */
  label: string;
  /** Its current value, as it should read ("$82"). */
  value: string;
  /** How it moved over the period ("+4.1%"). */
  delta?: string;
  /** Which way it went; read from the points when left out. */
  trend?: Trend;
  /** Whether going up is good news (sales) or bad (a price paid): colours the delta. */
  upIsGood?: boolean;
  /** The values over time, oldest first (two at least). */
  points: readonly number[];
  /** What each point stands for ("Jul", "Aug"…), under the chart. */
  labels?: readonly string[];
  /** Put before or after each value: a currency symbol before, any other unit after. */
  unit?: string;
  /** A filled line (the default) or bars, one per point. */
  variant?: 'area' | 'bars';
}

const TREND_SIGN: Record<Trend, string> = { up: '▲', down: '▼', flat: '' };

/** Good news, as the web's chart shows it. */
const GOOD = '#16a34a';
const CHART_HEIGHT = 120;

/** Which way the points went, first to last. */
function trendOf(points: readonly number[]): Trend {
  const first = points[0] ?? 0;
  const last = points.at(-1) ?? first;
  return last > first ? 'up' : last < first ? 'down' : 'flat';
}

/**
 * A figure and how it moved over time, as the web's trend chart: its label, its value with a
 * small coloured change, and its curve (or bars), without axes or rules.
 */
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
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const direction = trend ?? trendOf(points);
  const tone =
    direction === 'flat' ? colors.muted : (direction === 'up') === upIsGood ? GOOD : colors.danger;

  const data = points.map((point, index) => ({
    value: point,
    label: labels?.[index] ?? '',
    ...(variant === 'bars' ? { frontColor: colors.accent } : {}),
  }));
  const chartWidth = Math.max(width - 28, 60);
  const axisText = { color: colors.muted, fontSize: 10 };

  return (
    <View
      style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
    >
      <Text style={[styles.label, { color: colors.muted }]}>{label}</Text>
      <View style={styles.headline}>
        <Text style={styles.value}>{value}</Text>
        {delta ? (
          <View style={[styles.delta, { backgroundColor: `${tone}1f` }]}>
            <Text style={[styles.deltaText, { color: tone }]}>
              {TREND_SIGN[direction] ? `${TREND_SIGN[direction]} ` : ''}
              {delta}
            </Text>
          </View>
        ) : null}
      </View>
      {width > 0 ? (
        <View style={styles.chart}>
          {variant === 'bars' ? (
            <BarChart
              data={data}
              width={chartWidth}
              height={CHART_HEIGHT}
              barWidth={Math.max(8, chartWidth / (data.length * 2))}
              frontColor={colors.accent}
              hideAxesAndRules
              hideYAxisText
              disableScroll
              xAxisLabelTextStyle={axisText}
            />
          ) : (
            <LineChart
              data={data}
              width={chartWidth}
              height={CHART_HEIGHT}
              areaChart
              curved
              color={colors.accent}
              startFillColor={colors.accent}
              endFillColor={colors.surface}
              startOpacity={0.3}
              endOpacity={0}
              hideDataPoints
              hideAxesAndRules
              hideYAxisText
              initialSpacing={0}
              endSpacing={0}
              spacing={data.length > 1 ? chartWidth / (data.length - 1) : chartWidth}
              disableScroll
              xAxisLabelTextStyle={axisText}
            />
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 14, gap: 6 },
  label: { fontSize: 12 },
  headline: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  value: { fontSize: 22, fontWeight: '600' },
  delta: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  deltaText: { fontSize: 12, fontWeight: '600' },
  chart: { marginTop: 10 },
});
