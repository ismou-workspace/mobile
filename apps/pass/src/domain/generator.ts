/*
 * The password generator: a password of 8 to 128 characters from the character classes picked, each
 * class present at least once, or a passphrase of words from EFF's long list (the pass repository's
 * generator, same options and defaults). Pure: the random source is passed in (the app's is the
 * platform's CSPRNG, `src/random.ts`), so the rules are tested with a fixed one.
 */
import { long as EFF_WORDS } from '@wordlist/english-eff/long';

/** `password`: characters from the classes picked. `passphrase`: words, as Pass calls them. */
export type GeneratorKind = 'password' | 'passphrase';

export interface GeneratorOptions {
  kind: GeneratorKind;
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  digits: boolean;
  symbols: boolean;
  /** Leaves out what reads alike (I, l, 1, O, 0, o). */
  avoidAmbiguous: boolean;
  /** The number of words of a passphrase. */
  words: number;
  /** Put between the words of a passphrase: one of `SEPARATORS`. */
  separator: string;
  /** Each word of a passphrase starts with a capital letter. */
  capitalize: boolean;
  /** A digit is added to one of the words of a passphrase. */
  includeNumber: boolean;
}

export const GENERATOR_LENGTH = { min: 8, max: 128 } as const;
export const GENERATOR_WORDS = { min: 3, max: 12 } as const;
/** The separators a passphrase can use. */
export const SEPARATORS = ['-', '.', '_', ' '] as const;

export const DEFAULT_GENERATOR_OPTIONS: GeneratorOptions = {
  kind: 'password',
  length: 20,
  uppercase: true,
  lowercase: true,
  digits: true,
  symbols: true,
  avoidAmbiguous: false,
  words: 5,
  separator: '-',
  capitalize: true,
  includeNumber: true,
};

/** A uniform integer in `[0, max)`. */
export type RandomInt = (max: number) => number;

const SETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  digits: '0123456789',
  // The symbols sites accept the most often.
  symbols: '!#$%&*+-=?@^_',
} as const;

const AMBIGUOUS = /[Il1O0o]/g;

/** The length, within the range, as a whole number (the default when it isn't a number). */
export function clampLength(length: number): number {
  if (!Number.isFinite(length)) return DEFAULT_GENERATOR_OPTIONS.length;
  return Math.min(GENERATOR_LENGTH.max, Math.max(GENERATOR_LENGTH.min, Math.round(length)));
}

/** The word count, within the range, as a whole number (the default when it isn't a number). */
export function clampWords(words: number): number {
  if (!Number.isFinite(words)) return DEFAULT_GENERATOR_OPTIONS.words;
  return Math.min(GENERATOR_WORDS.max, Math.max(GENERATOR_WORDS.min, Math.round(words)));
}

/**
 * The character sets the options allow, each without its ambiguous characters when asked. Lowercase
 * alone when no class is picked: a password is never empty.
 */
export function characterSets(options: GeneratorOptions): string[] {
  const sets = (Object.keys(SETS) as (keyof typeof SETS)[])
    .filter((name) => options[name])
    .map((name) => (options.avoidAmbiguous ? SETS[name].replace(AMBIGUOUS, '') : SETS[name]));
  return sets.length > 0 ? sets : [SETS.lowercase];
}

/** A password for the options: one character of each set, the rest from all of them, shuffled. */
export function generatePassword(options: GeneratorOptions, randomInt: RandomInt): string {
  const sets = characterSets(options);
  const pool = sets.join('');
  const length = clampLength(options.length);
  const characters: string[] = sets.map((set) => set.charAt(randomInt(set.length)));
  while (characters.length < length) characters.push(pool.charAt(randomInt(pool.length)));
  for (let i = characters.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [characters[i], characters[j]] = [characters[j], characters[i]];
  }
  return characters.join('');
}

/**
 * A passphrase for the options: words drawn from EFF's long list (one uniform draw per word), each
 * capitalized when asked, a digit added to one of them when asked, joined by the separator.
 */
export function generatePassphrase(options: GeneratorOptions, randomInt: RandomInt): string {
  const count = clampWords(options.words);
  const words = Array.from({ length: count }, () => {
    const word = EFF_WORDS[randomInt(EFF_WORDS.length)] ?? '';
    return options.capitalize ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
  if (options.includeNumber) {
    const index = randomInt(words.length);
    words[index] = `${words[index]}${randomInt(10)}`;
  }
  return words.join(options.separator);
}

/** A password or a passphrase, as the options' kind says. */
export function generate(options: GeneratorOptions, randomInt: RandomInt): string {
  return options.kind === 'passphrase'
    ? generatePassphrase(options, randomInt)
    : generatePassword(options, randomInt);
}

/**
 * The randomness of what the options make: a password's length times the log of its alphabet; a
 * passphrase's words at log2 of the list (12.9 bits each), plus a digit's bits when one is added.
 */
export function entropyBits(options: GeneratorOptions): number {
  if (options.kind === 'passphrase') {
    const digit = options.includeNumber ? Math.log2(10) : 0;
    return clampWords(options.words) * Math.log2(EFF_WORDS.length) + digit;
  }
  const alphabet = new Set(characterSets(options).join('')).size;
  return clampLength(options.length) * Math.log2(alphabet);
}

export type StrengthLevel = 'weak' | 'fair' | 'strong';

/** How strong the options make a password: below 60 bits weak, below 90 fair, otherwise strong. */
export function strengthOf(options: GeneratorOptions): { level: StrengthLevel; bits: number } {
  const bits = entropyBits(options);
  const level: StrengthLevel = bits < 60 ? 'weak' : bits < 90 ? 'fair' : 'strong';
  return { level, bits };
}
