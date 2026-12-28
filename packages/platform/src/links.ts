import type { IsmouAppName } from '@ismou-workspace/mobile-account';

/** What a link may carry to Artemis: a conversation, a message, words for the field. */
const ARTEMIS_PARAMS = ['conversation', 'message', 'text'];

const PASS_PATHS = /^\/(item\/(?!form$)[\w-]+|generator)$/;

/**
 * The screen a link from outside opens in an app: the ones named here, after whatever the app asks
 * first. Anything else in a link is ignored, and opens the app's own screen.
 */
export function linkPath(app: IsmouAppName, link: string): string {
  const [path = '', query = ''] = link.replace(/^[a-z][a-z0-9+.-]*:\/*/i, '').split('?');
  const route = `/${path.replace(/^\/+|\/+$/g, '')}`;
  if (app === 'pass') return PASS_PATHS.test(route) ? route : '/';
  if (app !== 'artemis' || route !== '/') return '/';
  const asked = new URLSearchParams(query.split('#')[0]);
  const kept = new URLSearchParams();
  for (const name of ARTEMIS_PARAMS) {
    const value = asked.get(name);
    if (value) kept.set(name, value);
  }
  const search = kept.toString();
  return search ? `/?${search}` : '/';
}
