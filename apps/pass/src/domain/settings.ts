/*
 * The vault's settings (the vault stores them, encrypted, with the items): the auto-lock, the
 * generator's last choices, the sites' icons, the sign-up email and the sites never offered a save.
 * A write keeps every key the app doesn't know.
 */
import { autoLockMinutesOf, DEFAULT_AUTO_LOCK_MINUTES } from './auto-lock';
import {
  clampLength,
  clampWords,
  DEFAULT_GENERATOR_OPTIONS,
  type GeneratorKind,
  type GeneratorOptions,
  SEPARATORS,
} from './generator';
import type { Raw } from './items';

/** At most this many sites in the never-save list (the same bound as the web and the server). */
export const NEVER_SAVE_MAX = 1_000;

export interface VaultSettings {
  autoLockMinutes: number;
  generator: GeneratorOptions;
  /** Logins show their site's icon, which Pass' server fetches (it then learns the names of the sites). */
  siteIcons: boolean;
  /** The email sign-ups fill in; empty: the account's own. */
  signUpEmail: string;
  /** Sites (host names) where Pass never offers to save a login. */
  neverSave: string[];
  /** The first-steps card of the items list is dismissed (kept with the vault, so every device agrees). */
  onboardingDismissed: boolean;
}

export const DEFAULT_SETTINGS: VaultSettings = {
  autoLockMinutes: DEFAULT_AUTO_LOCK_MINUTES,
  generator: DEFAULT_GENERATOR_OPTIONS,
  siteIcons: true,
  signUpEmail: '',
  neverSave: [],
  onboardingDismissed: false,
};

type BooleanOption =
  | 'uppercase'
  | 'lowercase'
  | 'digits'
  | 'symbols'
  | 'avoidAmbiguous'
  | 'capitalize'
  | 'includeNumber';

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The generator's options from the settings: each one read, the default where it isn't valid. */
export function generatorOf(value: unknown): GeneratorOptions {
  const raw = isRecord(value) ? value : {};
  const flag = (key: BooleanOption): boolean => {
    const stored = raw[key];
    return typeof stored === 'boolean' ? stored : DEFAULT_GENERATOR_OPTIONS[key];
  };
  const stored = raw.separator;
  const separator =
    SEPARATORS.find((choice) => choice === stored) ?? DEFAULT_GENERATOR_OPTIONS.separator;
  const kind: GeneratorKind = raw.kind === 'passphrase' ? 'passphrase' : 'password';
  return {
    kind,
    length:
      typeof raw.length === 'number' ? clampLength(raw.length) : DEFAULT_GENERATOR_OPTIONS.length,
    uppercase: flag('uppercase'),
    lowercase: flag('lowercase'),
    digits: flag('digits'),
    symbols: flag('symbols'),
    avoidAmbiguous: flag('avoidAmbiguous'),
    words: typeof raw.words === 'number' ? clampWords(raw.words) : DEFAULT_GENERATOR_OPTIONS.words,
    separator,
    capitalize: flag('capitalize'),
    includeNumber: flag('includeNumber'),
  };
}

/** The never-save list: the strings only, without repeats, bounded. */
export function neverSaveOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const sites = value.filter((site): site is string => typeof site === 'string' && site !== '');
  return [...new Set(sites)].slice(0, NEVER_SAVE_MAX);
}

/** The settings of the vault's content. */
export function settingsOf(raw: Raw): VaultSettings {
  return {
    autoLockMinutes: autoLockMinutesOf(raw.autoLockMinutes),
    generator: generatorOf(raw.generator),
    siteIcons: typeof raw.siteIcons === 'boolean' ? raw.siteIcons : DEFAULT_SETTINGS.siteIcons,
    signUpEmail: typeof raw.signUpEmail === 'string' ? raw.signUpEmail : '',
    neverSave: neverSaveOf(raw.neverSave),
    onboardingDismissed: raw.onboardingDismissed === true,
  };
}

/** The content to save: the settings changed over the content as it was. */
export function patchSettings(raw: Raw, settings: VaultSettings): Raw {
  const generator = isRecord(raw.generator) ? raw.generator : {};
  return {
    ...raw,
    autoLockMinutes: settings.autoLockMinutes,
    generator: { ...generator, ...settings.generator },
    siteIcons: settings.siteIcons,
    signUpEmail: settings.signUpEmail,
    neverSave: settings.neverSave,
    onboardingDismissed: settings.onboardingDismissed,
  };
}

/** The host of a typed site: lower case, no scheme, no path. Empty when nothing usable is typed. */
export function hostOf(typed: string): string {
  const trimmed = typed.trim().toLowerCase();
  const withoutScheme = trimmed.replace(/^[a-z]+:\/\//, '');
  const host = withoutScheme.split(/[/?#]/)[0] ?? '';
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(host) ? host : '';
}
