import { linkPath } from '@ismou-workspace/mobile-platform';

/** What a link from outside opens: only what the app lets one name. */
export const redirectSystemPath = ({ path }: { path: string }) => linkPath('contacts', path);
