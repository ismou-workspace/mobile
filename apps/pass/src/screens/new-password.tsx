import { PasswordField, Strength } from '@ismou-workspace/mobile-ui';
import {
  MASTER_PASSWORD_MIN_LENGTH,
  MASTER_PASSWORD_MIN_SCORE,
  passwordStrength,
  type StrengthScore,
} from '@ismou-workspace/pass-contracts/items';
import { useEffect, useState } from 'react';
import { newPasswordProblem } from '../domain/new-password';
import { useMessages } from '../translations';

/** A master password being chosen, typed twice. `check` says what is wrong with it, if anything. */
export function useNewPassword() {
  const t = useMessages().setup;
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [score, setScore] = useState<StrengthScore>(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    void passwordStrength(password).then((result) => {
      if (current) setScore(result.score);
    });
    return () => {
      current = false;
    };
  }, [password]);

  const check = async () => {
    const { score: now } = await passwordStrength(password);
    const problem = newPasswordProblem(password, confirm, now, MASTER_PASSWORD_MIN_SCORE);
    setError(problem && { short: t.tooShort, weak: t.tooEasy, mismatch: t.mismatch }[problem]);
    return problem === null;
  };

  return { password, setPassword, confirm, setConfirm, score, error, check };
}

export function NewPasswordFields({
  value,
  label,
  confirmLabel,
}: {
  value: ReturnType<typeof useNewPassword>;
  label: string;
  confirmLabel: string;
}) {
  const t = useMessages().setup;
  return (
    <>
      <PasswordField
        label={label}
        hint={t.hint}
        value={value.password}
        onChangeText={value.setPassword}
      />
      {value.password ? (
        <Strength
          score={value.score}
          tooShort={value.password.length < MASTER_PASSWORD_MIN_LENGTH}
        />
      ) : null}
      <PasswordField
        label={confirmLabel}
        value={value.confirm}
        onChangeText={value.setConfirm}
        error={value.error ?? undefined}
      />
    </>
  );
}
