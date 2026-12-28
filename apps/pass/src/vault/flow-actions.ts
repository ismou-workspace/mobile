import {
  generate,
  rememberGenerated,
  type SettingsContent,
  SettingsContentSchema,
} from '@ismou-workspace/pass-contracts/items';
import { type Caller, callerLabel } from '../domain/caller';
import { neverSaveFor } from '../domain/never-save';
import { vault } from './bridge';

/*
 * The system's flows are run over the whole app, outside the screens' data: they read the account's
 * settings themselves.
 */
const readSettings = async () => SettingsContentSchema.parse(await vault.getSettings());

const keep = (settings: SettingsContent) => vault.saveSettings(settings);

/** A password from the account's generator, kept in its history, written into the page. */
export async function fillStrongPassword(caller: Caller, language: 'en' | 'fr'): Promise<void> {
  // Offline, the defaults make it and the history misses it: the page still gets a strong password.
  const settings = await readSettings().catch(() => null);
  const password = generate(settings?.generator, language);
  if (settings) {
    await keep(rememberGenerated(settings, password, callerLabel(caller))).catch(() => undefined);
  }
  await vault.completeGenerate(password);
}

export async function neverSaveOn(caller: Caller): Promise<void> {
  await keep(neverSaveFor(await readSettings(), caller));
}
