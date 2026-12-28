import { appIconSvg } from '@ismou-workspace/ui/brand';
import { describe, expect, it } from 'vitest';

describe('Artemis’s tile', () => {
  it('keeps its ground and loses the picture drawn over it', () => {
    const xml = appIconSvg('artemis').replace(/<svg x=.*<\/svg>(?=<\/svg>$)/, '');
    expect(xml).toContain('<linearGradient');
    expect(xml).not.toContain('<image');
    expect(xml.endsWith('</svg>')).toBe(true);
  });
});
