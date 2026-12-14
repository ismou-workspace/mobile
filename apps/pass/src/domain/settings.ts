/*
 * The vault's settings (the vault stores them, encrypted, with the items): the auto-lock and the
 * generator's last choices. A write keeps every key the app doesn't know.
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

export interface VaultSettings {
  autoLockMinutes: number;
  generator: GeneratorOptions;
}

export const DEFAULT_SETTINGS: VaultSettings = {
  autoLockMinutes: DEFAULT_AUTO_LOCK_MINUTES,
  generator: DEFAULT_GENERATOR_OPTIONS,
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

/** The settings of the vault's content. */
export function settingsOf(raw: Raw): VaultSettings {
  return {
    autoLockMinutes: autoLockMinutesOf(raw.autoLockMinutes),
    generator: generatorOf(raw.generator),
  };
}

/** The content to save: the settings changed over the content as it was. */
export function patchSettings(raw: Raw, settings: VaultSettings): Raw {
  const generator = isRecord(raw.generator) ? raw.generator : {};
  return {
    ...raw,
    autoLockMinutes: settings.autoLockMinutes,
    generator: { ...generator, ...settings.generator },
  };
}
