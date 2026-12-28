import { describe, expect, it } from 'vitest';
import { linkPath } from '../src/links';

describe('a link that opens an app', () => {
  it('opens Artemis on a conversation, a message or some words, and nothing more', () => {
    expect(linkPath('artemis', 'ismou-artemis:///?conversation=c1&message=m2')).toBe(
      '/?conversation=c1&message=m2',
    );
    expect(linkPath('artemis', 'ismou-artemis:///?text=Buy%20milk&send=1')).toBe('/?text=Buy+milk');
    expect(linkPath('artemis', 'ismou-artemis:///settings')).toBe('/');
  });

  it('opens an item or the generator in Pass', () => {
    expect(linkPath('pass', 'ismou-pass:///item/5f0c-9a_1')).toBe('/item/5f0c-9a_1');
    expect(linkPath('pass', 'ismou-pass:///generator')).toBe('/generator');
    expect(linkPath('pass', 'ismou-pass:///item/form?id=1')).toBe('/');
    expect(linkPath('pass', 'ismou-pass:///settings')).toBe('/');
  });

  it('opens Contacts and Ismou on their one screen', () => {
    expect(linkPath('contacts', 'ismou-contacts:///anything?x=1')).toBe('/');
    expect(linkPath('ismou', 'ismou:///')).toBe('/');
  });
});
