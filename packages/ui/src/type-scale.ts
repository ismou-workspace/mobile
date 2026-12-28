import { colors } from './tokens';

/** The text styles: size and line in points, weight, and spacing as a share of the size. */
const SCALE = {
  poster: { size: 34, line: 38, spacing: -0.04, weight: '500' },
  title: { size: 28, line: 32, spacing: -0.03, weight: '500' },
  subtitle: { size: 20, line: 24, spacing: -0.02, weight: '500' },
  read: { size: 18, line: 28, spacing: 0, weight: '400' },
  body: { size: 16, line: 24, spacing: 0, weight: '400' },
  small: { size: 14, line: 20, spacing: 0, weight: '400' },
} as const;

export type TextVariant = keyof typeof SCALE;

/** Text follows Android's font size up to twice its own: rows grow, nothing is cut. */
export const MAX_FONT_SCALE = 2;

export function variantStyle(variant: TextVariant) {
  const { size, line, spacing, weight } = SCALE[variant];
  return {
    fontSize: size,
    lineHeight: line,
    letterSpacing: Number((size * spacing).toFixed(2)),
    fontWeight: weight,
    color: variant === 'small' ? colors.grey : colors.ink,
  };
}

/** Host Grotesk has one family per weight, as Android needs them. */
export const FAMILIES = {
  regular: 'HostGrotesk_400Regular',
  medium: 'HostGrotesk_500Medium',
  semiBold: 'HostGrotesk_600SemiBold',
} as const;

/** The family drawing a `fontWeight`; 600 is the heaviest of the design system. */
export function fontFamily(weight: string | number | undefined): string {
  const value = String(weight ?? '400');
  if (value === '500' || value === 'medium') return FAMILIES.medium;
  if (value === 'bold' || value === 'semibold' || Number(value) >= 600) return FAMILIES.semiBold;
  return FAMILIES.regular;
}
