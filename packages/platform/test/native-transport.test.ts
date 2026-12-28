import { beforeEach, describe, expect, it, vi } from 'vitest';

const account = vi.hoisted(() => ({
  tokens: [] as string[],
  getAccessToken: vi.fn(),
  invalidateAccessToken: vi.fn(async (_token: string) => {}),
}));
const network = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock('@ismou-workspace/mobile-account', () => ({
  getAccessToken: account.getAccessToken,
  invalidateAccessToken: account.invalidateAccessToken,
}));
vi.mock('expo/fetch', () => ({ fetch: network.fetch }));

const { createNativeTransport, pathAt } = await import('../src/native-transport');

/** The Authorization header each request went with. */
const sentTokens = () =>
  network.fetch.mock.calls.map(([, init]) => new Headers(init.headers).get('Authorization'));

beforeEach(() => {
  account.tokens = ['first', 'second'];
  account.getAccessToken.mockReset().mockImplementation(async () => account.tokens[0]);
  account.invalidateAccessToken.mockClear().mockImplementation(async (token: string) => {
    account.tokens = account.tokens.filter((kept) => kept !== token);
  });
  network.fetch.mockReset();
});

describe('the native transport', () => {
  it('calls the app at its address, with the account’s session', async () => {
    network.fetch.mockResolvedValue(new Response('{}'));
    const transport = createNativeTransport('pass', 'https://pass.example/');

    await transport.fetch('/api/conversations', { method: 'GET' });

    expect(network.fetch).toHaveBeenCalledWith(
      'https://pass.example/api/conversations',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(sentTokens()).toEqual(['Bearer first']);
    expect(transport.url('/api/files/1')).toBe('https://pass.example/api/files/1');
    expect(transport.url('https://elsewhere.example/a.png')).toBe(
      'https://elsewhere.example/a.png',
    );
  });

  it('forgets a refused token and asks once more with another', async () => {
    network.fetch
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response('{}'));
    const transport = createNativeTransport('pass', 'https://pass.example');

    const response = await transport.fetch('/api/conversations');

    expect(response.status).toBe(200);
    expect(account.invalidateAccessToken).toHaveBeenCalledWith('first');
    expect(sentTokens()).toEqual(['Bearer first', 'Bearer second']);
  });

  it('asks only once more: a second refusal is the answer', async () => {
    network.fetch.mockImplementation(async () => new Response(null, { status: 401 }));
    const transport = createNativeTransport('pass', 'https://pass.example');

    const response = await transport.fetch('/api/conversations');

    expect(response.status).toBe(401);
    expect(network.fetch).toHaveBeenCalledTimes(2);
  });

  it('gives a picture the session’s headers', async () => {
    const transport = createNativeTransport('pass', 'https://pass.example');
    await expect(transport.authorization()).resolves.toEqual({ Authorization: 'Bearer first' });
  });
});

describe('pathAt', () => {
  it('sends Artemis’s client to the paths the core serves', () => {
    expect(pathAt('artemis', '/api/platform/session')).toBe('/api/artemis/session');
    expect(pathAt('artemis', '/api/core/entities/note?search=a')).toBe(
      '/api/entities/note?search=a',
    );
    expect(pathAt('artemis', '/api/artemis/conversations/main')).toBe(
      '/api/artemis/conversations/main',
    );
  });

  it('leaves Pass’s paths to its server', () => {
    expect(pathAt('pass', '/api/platform/session')).toBe('/api/platform/session');
    expect(pathAt('pass', '/api/vault')).toBe('/api/vault');
  });
});
