import type { AppBrand, PaletteColor } from '@ismou-workspace/ui/brand';

/**
 * Pass's mark and primary. The suite's brand registry (`@ismou-workspace/ui/brand`) has no `pass`
 * yet: until it does, Pass borrows the Account's mark and blue. Both are set here only, so
 * the day `pass` is released, these two lines change and nothing else does.
 */
export const PASS_BRAND = 'account' as AppBrand;
export const PASS_PRIMARY: PaletteColor = 'blue';
