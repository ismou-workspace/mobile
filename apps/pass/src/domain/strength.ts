/*
 * How hard a password is to guess: zxcvbn (English and French dictionaries), as the web client asks
 * it, so a master password good on one is good on the other. The dictionaries are large: loaded on
 * first use.
 */

/** From 0 (guessed at once) to 4 (out of reach). */
export type StrengthScore = 0 | 1 | 2 | 3 | 4;

/** What Pass asks of a master password, the web client's rule. */
export const MASTER_PASSWORD_MIN_SCORE: StrengthScore = 3;

type Checker = (password: string) => StrengthScore;

let checker: Promise<Checker> | undefined;

function loadChecker(): Promise<Checker> {
  checker ??= Promise.all([
    import('@zxcvbn-ts/core'),
    import('@zxcvbn-ts/language-common'),
    import('@zxcvbn-ts/language-en'),
    import('@zxcvbn-ts/language-fr'),
  ]).then(([core, common, en, fr]) => {
    const factory = new core.ZxcvbnFactory({
      graphs: common.adjacencyGraphs,
      dictionary: { ...common.dictionary, ...en.dictionary, ...fr.dictionary },
      translations: en.translations,
    });
    return (password) => factory.check(password).score as StrengthScore;
  });
  return checker;
}

export async function passwordScore(password: string): Promise<StrengthScore> {
  if (!password) return 0;
  return (await loadChecker())(password.slice(0, 256));
}

/** Whether a master password is hard enough to guess. */
export async function isStrongEnough(password: string): Promise<boolean> {
  return (await passwordScore(password)) >= MASTER_PASSWORD_MIN_SCORE;
}
