import type { GeneratorOptions } from '@ismou-workspace/pass-contracts/items';

export type CharacterSet = 'uppercase' | 'lowercase' | 'digits' | 'symbols';

const SETS: readonly CharacterSet[] = ['uppercase', 'lowercase', 'digits', 'symbols'];

/** The only set left on, which can't be turned off. */
export function lastSet(options: GeneratorOptions): CharacterSet | undefined {
  const on = SETS.filter((set) => options[set]);
  return on.length === 1 ? on[0] : undefined;
}

export function toggleSet(options: GeneratorOptions, set: CharacterSet): Partial<GeneratorOptions> {
  return lastSet(options) === set ? {} : { [set]: !options[set] };
}
