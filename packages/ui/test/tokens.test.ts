import { TINTS, TOKENS } from '@ismou-workspace/ui/brand';
import { describe, expect, it } from 'vitest';
import { colors, shadows, tint } from '../src/tokens';
import { fontFamily, variantStyle } from '../src/type-scale';

describe('tokens', () => {
  it('are the web’s own plain values', () => {
    expect(colors).toBe(TOKENS.colors);
    expect(tint('lilac')).toBe(TINTS.lilac);
    expect(shadows.float).toBe(TOKENS.shadows.float);
    for (const value of Object.values(colors)) expect(value).toMatch(/^#[0-9a-f]{6,8}$/);
  });

  it('spaces the letters by the size', () => {
    expect(variantStyle('poster').letterSpacing).toBe(-1.36);
    expect(variantStyle('title').letterSpacing).toBe(-0.84);
    expect(variantStyle('body').letterSpacing).toBe(0);
    expect(variantStyle('small').color).toBe(colors.grey);
  });

  it('draws each weight in its family, 600 at most', () => {
    expect(fontFamily(undefined)).toBe('HostGrotesk_400Regular');
    expect(fontFamily('500')).toBe('HostGrotesk_500Medium');
    expect(fontFamily('bold')).toBe('HostGrotesk_600SemiBold');
    expect(fontFamily(800)).toBe('HostGrotesk_600SemiBold');
  });
});
