import { long as EFF_WORDS } from '@wordlist/english-eff/long';
import { describe, expect, it } from 'vitest';
import {
  characterSets,
  clampLength,
  clampWords,
  DEFAULT_GENERATOR_OPTIONS,
  type GeneratorOptions,
  generate,
  generatePassphrase,
  generatePassword,
  SEPARATORS,
  strengthOf,
} from '../src/domain/generator';

/** A deterministic source of uniform integers: mulberry32, for the tests only. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return (max: number) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const unit = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return Math.floor(unit * max);
  };
}

/** A fixed source that records every bound it is asked for, and answers with `pick`. */
function recording(pick: (max: number) => number) {
  const asked: number[] = [];
  const source = (max: number) => {
    asked.push(max);
    return pick(max);
  };
  return { source, asked };
}

const AMBIGUOUS = /[Il1O0o]/;

const options = (patch: Partial<GeneratorOptions> = {}): GeneratorOptions => ({
  ...DEFAULT_GENERATOR_OPTIONS,
  ...patch,
});

const phrase = (patch: Partial<GeneratorOptions> = {}): GeneratorOptions =>
  options({ kind: 'passphrase', ...patch });

describe('generatePassword', () => {
  it('makes a password of the length asked, clamped to 8 to 64', () => {
    expect(generatePassword(options({ length: 20 }), seeded(1))).toHaveLength(20);
    expect(generatePassword(options({ length: 3 }), seeded(1))).toHaveLength(8);
    expect(generatePassword(options({ length: 900 }), seeded(1))).toHaveLength(64);
    expect(clampLength(Number.NaN)).toBe(DEFAULT_GENERATOR_OPTIONS.length);
  });

  it('has at least one character of every class picked', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const password = generatePassword(options({ length: 8 }), seeded(seed));
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[0-9]/);
      expect(password).toMatch(/[!#$%&*+\-=?@^_]/);
    }
  });

  it('uses only the classes picked', () => {
    const password = generatePassword(
      options({ length: 64, uppercase: false, symbols: false, digits: false }),
      seeded(7),
    );
    expect(password).toMatch(/^[a-z]+$/);
  });

  it('leaves out the ambiguous characters when asked', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const password = generatePassword(
        options({ length: 64, avoidAmbiguous: true }),
        seeded(seed),
      );
      expect(password).not.toMatch(AMBIGUOUS);
    }
  });

  it('falls back to lowercase when no class is picked', () => {
    const none = options({ uppercase: false, lowercase: false, digits: false, symbols: false });
    expect(characterSets(none)).toEqual(['abcdefghijklmnopqrstuvwxyz']);
    expect(generatePassword(none, seeded(3))).toMatch(/^[a-z]{20}$/);
  });

  it('draws from the source it is given, never from one that is fixed', () => {
    const passwords = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) passwords.add(generatePassword(options(), seeded(seed)));
    expect(passwords.size).toBe(20);
  });
});

describe('generatePassphrase', () => {
  it('makes the number of words asked, clamped to 3 to 12', () => {
    // The separator '.' is in no word of the list: splitting on it counts the words.
    const count = (words: number) =>
      generatePassphrase(phrase({ words, separator: '.', includeNumber: false }), seeded(2)).split(
        '.',
      ).length;
    expect(count(5)).toBe(5);
    expect(count(1)).toBe(3);
    expect(count(40)).toBe(12);
    expect(clampWords(Number.NaN)).toBe(DEFAULT_GENERATOR_OPTIONS.words);
  });

  it('joins the words with the separator picked, whichever it is', () => {
    const source = () => 0;
    for (const separator of SEPARATORS) {
      const out = generatePassphrase(
        phrase({ words: 4, separator, capitalize: true, includeNumber: false }),
        source,
      );
      // With every draw at 0, each word is the list's first one, capitalized.
      expect(out).toBe(Array.from({ length: 4 }, () => 'Abacus').join(separator));
    }
  });

  it('never makes an empty word, with or without a digit', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const out = generatePassphrase(phrase({ words: 6, separator: '.' }), seeded(seed));
      for (const word of out.split('.')) {
        // Four words of the list have a hyphen (felt-tip, t-shirt...): a letter, then letters or hyphens.
        expect(word.replace(/[0-9]$/, '')).toMatch(/^[A-Za-z][A-Za-z-]*$/);
      }
    }
  });

  it('draws each word with one uniform draw over the list, then the digit and its word', () => {
    const { source, asked } = recording(() => 0);
    generatePassphrase(phrase({ words: 4, includeNumber: true }), source);
    // Four words over the whole list, the digit's word among the four, then the digit (0 to 9).
    expect(asked).toEqual([
      EFF_WORDS.length,
      EFF_WORDS.length,
      EFF_WORDS.length,
      EFF_WORDS.length,
      4,
      10,
    ]);
  });

  it('takes the list entry the source names, and no other', () => {
    const last = EFF_WORDS.length - 1;
    const { source } = recording((max) => max - 1);
    const out = generatePassphrase(
      phrase({ words: 3, separator: '.', capitalize: false, includeNumber: false }),
      source,
    );
    expect(out).toBe(`${EFF_WORDS[last]}.${EFF_WORDS[last]}.${EFF_WORDS[last]}`);
  });

  it('capitalizes the words when asked, and adds one digit to one of them', () => {
    const source = () => 0;
    expect(
      generatePassphrase(
        phrase({ words: 3, separator: '.', capitalize: true, includeNumber: true }),
        source,
      ),
    ).toBe('Abacus0.Abacus.Abacus');
    expect(
      generatePassphrase(
        phrase({ words: 3, separator: '.', capitalize: false, includeNumber: false }),
        source,
      ),
    ).toBe('abacus.abacus.abacus');
  });

  it('is the generator of the kind the options name', () => {
    const fixed = (max: number) => max - 1;
    expect(generate(phrase({ words: 3 }), fixed)).toBe(
      generatePassphrase(phrase({ words: 3 }), fixed),
    );
    expect(generate(options({ length: 12 }), fixed)).toBe(
      generatePassword(options({ length: 12 }), fixed),
    );
  });

  it('counts the bits of the list per word, plus a digit', () => {
    expect(strengthOf(phrase({ words: 5, includeNumber: false })).bits).toBeCloseTo(
      5 * Math.log2(EFF_WORDS.length),
      5,
    );
    expect(strengthOf(phrase({ words: 5, includeNumber: true })).bits).toBeCloseTo(
      5 * Math.log2(EFF_WORDS.length) + Math.log2(10),
      5,
    );
  });

  it("defaults to Pass's choices: five words, hyphen, capitals, a digit", () => {
    expect(DEFAULT_GENERATOR_OPTIONS).toMatchObject({
      kind: 'password',
      words: 5,
      separator: '-',
      capitalize: true,
      includeNumber: true,
    });
  });
});

describe('strengthOf', () => {
  it('grades by the randomness of the options', () => {
    expect(
      strengthOf(options({ length: 8, symbols: false, digits: false, uppercase: false })).level,
    ).toBe('weak');
    expect(strengthOf(options({ length: 12 })).level).toBe('fair');
    expect(strengthOf(options({ length: 20 })).level).toBe('strong');
  });

  it('counts the bits of the alphabet times the length', () => {
    const lowercase = options({
      length: 10,
      uppercase: false,
      digits: false,
      symbols: false,
    });
    expect(strengthOf(lowercase).bits).toBeCloseTo(10 * Math.log2(26), 5);
  });
});
