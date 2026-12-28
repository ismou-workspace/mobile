import { describe, expect, it } from 'vitest';
import { callerLabel, servesCaller, withCallerLink } from '../src/domain/caller';
import { candidatesFor, type PickRequest } from '../src/domain/picker';
import { item } from './items';

const app = { packageName: 'net.example.app' };
const fill: PickRequest = { kind: 'login', purpose: 'fill', caller: app };

const linked = item('1', { type: 'login', title: 'Zed', urls: ['androidapp://net.example.app'] });
const other = item('2', { type: 'login', title: 'Ada', urls: ['https://example.com'] });
const card = item('3', { type: 'card', title: 'Visa' });
const trashed = item('4', { type: 'login', title: 'Gone' }, { trashedAt: '2026-05-01T00:00:00Z' });

describe('the picker', () => {
  it('puts the logins linked to the app apart from the others', () => {
    const { linked: first, others } = candidatesFor([other, card, trashed, linked], fill);
    expect(first.map(({ id }) => id)).toEqual(['1']);
    expect(others.map(({ id }) => id)).toEqual(['2']);
  });

  it('offers a passkey only from the logins holding one for the site', () => {
    const request: PickRequest = { ...fill, kind: 'passkey', rpId: 'example.com' };
    expect(candidatesFor([linked, other], request)).toEqual({ linked: [], others: [] });
  });

  it('never serves an HTTP page with an HTTPS login', () => {
    expect(servesCaller(['https://example.com'], { web: 'http://example.com' })).toBe(false);
    expect(servesCaller(['https://example.com'], { web: 'https://login.example.com' })).toBe(true);
  });

  it('links the caller once, by its package or origin', () => {
    expect(withCallerLink([], app)).toEqual(['androidapp://net.example.app']);
    expect(withCallerLink(linked.content.type === 'login' ? linked.content.urls : [], app)).toEqual(
      ['androidapp://net.example.app'],
    );
    expect(callerLabel({ web: 'https://example.com' })).toBe('example.com');
  });
});
