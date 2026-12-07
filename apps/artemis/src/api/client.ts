import { fillPath } from '@ismou-workspace/contracts';
import { getAccessToken, getAppUrl, invalidateAccessToken } from '@ismou-workspace/mobile-account';
import type { z } from 'zod';

/** Artemis refused a request: its status, and the reason it gave. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** How the device reaches Artemis: its address, and an app token of the account for it. */
export type ArtemisAccess = { url: string; token: string };

/**
 * An app token for Artemis (the core's token of the device account, exchanged for one Artemis
 * accepts), and Artemis's address, which the core's launcher gave with it.
 */
export async function getArtemisAccess(): Promise<ArtemisAccess> {
  const token = await getAccessToken('artemis');
  const url = await getAppUrl('artemis');
  if (!url) throw new ApiError(404, 'This Ismou has no Artemis.');
  return { url: url.replace(/\/+$/, ''), token };
}

/** An address of Artemis's API: its route, its parameters filled. */
export const apiPath = (route: string, params: Record<string, string> = {}) =>
  fillPath(route, params);

type RequestOptions = Omit<RequestInit, 'body'> & {
  /** Sent as JSON. */
  json?: unknown;
  /** Sent as it is (a form of files). */
  body?: BodyInit;
};

async function errorOf(response: Response): Promise<ApiError> {
  const text = await response.text().catch(() => '');
  let message = text || response.statusText || `Artemis answered ${response.status}.`;
  try {
    const body = JSON.parse(text) as { error?: { message?: string }; message?: string };
    message = body.error?.message ?? body.message ?? message;
  } catch {
    // Not JSON: its text says it.
  }
  return new ApiError(response.status, message);
}

/** A request to Artemis's API with the account's app token; a refused token is replaced once. */
export async function request(path: string, options: RequestOptions = {}): Promise<Response> {
  const { json, body, ...init } = options;
  const send = async ({ url, token }: ArtemisAccess) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);
    if (json !== undefined) headers.set('Content-Type', 'application/json');
    return fetch(`${url}${path}`, {
      ...init,
      headers,
      body: json !== undefined ? JSON.stringify(json) : body,
    });
  };
  const access = await getArtemisAccess();
  let response = await send(access);
  if (response.status === 401) {
    await invalidateAccessToken(access.token);
    response = await send(await getArtemisAccess());
  }
  if (!response.ok) throw await errorOf(response);
  return response;
}

/** A request whose answer is JSON of `schema`. */
export async function requestJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  options?: RequestOptions,
): Promise<z.output<Schema>> {
  const response = await request(path, options);
  return schema.parse(await response.json());
}

/** A request answered with no content (204). */
export async function requestNothing(path: string, options?: RequestOptions): Promise<void> {
  await request(path, options);
}

/** A file of the phone, as `fetch` sends it in a form. */
export type LocalFile = { uri: string; name: string; type: string };

/** A form with one file under `field`, and other fields beside it. */
export function formWith(field: string, file: LocalFile, fields: Record<string, string> = {}) {
  const form = new FormData();
  // React Native's fetch reads a file of the phone from its `uri`.
  form.append(field, file as unknown as Blob);
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  return form;
}
