import { type AppTransport, xhrUpload } from '@ismou-workspace/app-client';
import { APP_PROTOCOL_PATHS } from '@ismou-workspace/contracts';
import {
  type AppScope,
  getAccessToken,
  invalidateAccessToken,
} from '@ismou-workspace/mobile-account';
import { fetch as expoFetch } from 'expo/fetch';

const UNAUTHORIZED = 401;

/**
 * Where a path an app's client asks is served. Pass's is at its own server, as asked. Artemis is
 * part of the core: its session is under `/api/artemis`, and what an app reaches through its
 * relay (`/api/core/…`) is the core's own `/api/…`.
 */
export function pathAt(app: AppScope, path: string): string {
  if (app !== 'artemis') return path;
  if (path === APP_PROTOCOL_PATHS.session) return '/api/artemis/session';
  if (path.startsWith(`${APP_PROTOCOL_PATHS.coreRelay}/`)) {
    return `/api${path.slice(APP_PROTOCOL_PATHS.coreRelay.length)}`;
  }
  return path;
}

/** A native client's way to its app: transport, and what a picture of the app needs. */
export interface NativeTransport extends AppTransport {
  /** The headers a request the client doesn't make itself (a picture) needs: the session's. */
  authorization(): Promise<Record<string, string>>;
  /** Forgets the session at the app: the next request opens a new one. */
  renewSession(): Promise<void>;
}

/**
 * How a mobile app reaches its platform app: at the app's address (`appUrl`, as the core's
 * launcher gives it), with the device account's session at the app as a Bearer token. A token
 * refused (`401`: the session ended) is forgotten, and the request sent again once with another.
 * Streams go through Expo's `fetch`, which reads a body as it comes.
 */
export function createNativeTransport(app: AppScope, appUrl: string): NativeTransport {
  const base = appUrl.replace(/\/+$/, '');
  const url = (path: string) =>
    /^[a-z][a-z0-9+.-]*:/i.test(path) ? path : `${base}${pathAt(app, path)}`;

  /** Runs `send` with a token, then once more with another if the first was refused. */
  async function withToken<Result>(
    send: (token: string) => Promise<Result>,
    refused: (result: Result) => boolean,
  ): Promise<Result> {
    const token = await getAccessToken(app);
    const result = await send(token);
    if (!refused(result)) return result;
    await invalidateAccessToken(token);
    return send(await getAccessToken(app));
  }

  return {
    url,

    fetch: (path, init = {}) =>
      withToken(
        (token) => {
          const headers = new Headers(init.headers);
          headers.set('Authorization', `Bearer ${token}`);
          // Expo's `fetch` takes the standard init; its own types are narrower than the DOM's.
          return expoFetch(url(path), {
            ...init,
            headers,
          } as Parameters<typeof expoFetch>[1]) as unknown as Promise<Response>;
        },
        (response) => response.status === UNAUTHORIZED,
      ),

    upload: (path, form, request = {}) =>
      withToken(
        (token) =>
          xhrUpload(url(path), form, request, (xhr) => {
            xhr.setRequestHeader('Authorization', `Bearer ${token}`);
          }),
        (response) => response.status === UNAUTHORIZED,
      ),

    async authorization() {
      return { Authorization: `Bearer ${await getAccessToken(app)}` };
    },

    async renewSession() {
      await invalidateAccessToken(await getAccessToken(app));
    },
  };
}
