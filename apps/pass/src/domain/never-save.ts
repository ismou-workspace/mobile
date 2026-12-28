import type { SettingsContent } from '@ismou-workspace/pass-contracts/items';
import { hostOf } from '@ismou-workspace/pass-contracts/items';
import type { Caller } from './caller';

/** The settings with the caller in "Never save on": its site, or its app. */
export function neverSaveFor(settings: SettingsContent, caller: Caller): SettingsContent {
  if ('packageName' in caller) {
    return { ...settings, neverSaveApps: withOne(settings.neverSaveApps, caller.packageName) };
  }
  return { ...settings, neverSave: withOne(settings.neverSave, hostOf(caller.web)) };
}

/** The settings with one site or app offered saving again. */
export function saveAgainOn(
  settings: SettingsContent,
  entry: { site: string } | { app: string },
): SettingsContent {
  return 'site' in entry
    ? { ...settings, neverSave: settings.neverSave.filter((site) => site !== entry.site) }
    : { ...settings, neverSaveApps: settings.neverSaveApps.filter((app) => app !== entry.app) };
}

const withOne = (list: readonly string[], value: string) =>
  !value || list.includes(value) ? [...list] : [...list, value];
