import { type AppBrand, appFaviconSvg } from '@ismou-workspace/ui/brand';
import { useMemo } from 'react';
import { SvgXml } from 'react-native-svg';

/**
 * An app's icon as the suite draws it: its glyph in white on a rounded tile of its colour, the
 * same mark as its launcher icon and its web favicon.
 */
export function AppIcon({
  brand,
  size = 96,
  label,
}: {
  brand: AppBrand;
  size?: number;
  /** The app's name, for screen readers; leave out when its name is written next to it. */
  label?: string;
}) {
  // The parser of react-native-svg has no use for the favicon's `<title>`.
  const xml = useMemo(() => appFaviconSvg(brand).replace(/<title>.*?<\/title>/, ''), [brand]);
  return (
    <SvgXml
      xml={xml}
      width={size}
      height={size}
      accessible={label !== undefined}
      accessibilityLabel={label}
    />
  );
}
