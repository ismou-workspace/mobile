import {
  Button,
  Segments,
  SettingRow,
  Slider,
  Strength,
  Text,
  useToast,
} from '@ismou-workspace/mobile-ui';
import {
  type GeneratorOptions,
  generate,
  passwordStrength,
  rememberGenerated,
  type StrengthScore,
} from '@ismou-workspace/pass-contracts/items';
import { useLocale } from '@ismou-workspace/translations/react';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { lastSet, toggleSet } from '../domain/generator-sets';
import { languageOf } from '../domain/passphrase';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { useActions } from '../vault/use-actions';

/** How long after the last change the settings are kept. */
const KEEP_AFTER_MS = 1_000;

const SEPARATORS = ['-', ' ', '.', '_'] as const;
const SETS = ['uppercase', 'lowercase', 'digits', 'symbols'] as const;

/**
 * The generator: a password, its strength, and the settings it is made with, kept in the account's.
 * With `onUse` it fills a field; without, it copies and saves as a login.
 */
export function GeneratorPanel({
  onUse,
  onSaveAsLogin,
}: {
  onUse?: (password: string) => void;
  onSaveAsLogin?: (password: string) => void;
}) {
  const t = useMessages().generator;
  const locale = useLocale();
  const toast = useToast();
  const actions = useActions();
  const { settings, saveSettings } = useVaultData();
  const language = languageOf(locale);
  const [options, setOptions] = useState<GeneratorOptions>(settings.generator);
  const [password, setPassword] = useState(() => generate(settings.generator, language));
  const [score, setScore] = useState<StrengthScore>(0);
  const changed = useRef(false);

  const change = (next: Partial<GeneratorOptions>) => {
    const merged = { ...options, ...next };
    changed.current = true;
    setOptions(merged);
    setPassword(generate(merged, language));
  };

  useEffect(() => {
    let current = true;
    void passwordStrength(password).then((result) => {
      if (current) setScore(result.score);
    });
    return () => {
      current = false;
    };
  }, [password]);

  useEffect(() => {
    if (!changed.current) return;
    const timer = setTimeout(
      () =>
        void saveSettings((current) => ({ ...current, generator: options })).catch(() =>
          toast({ message: t.title }),
        ),
      KEEP_AFTER_MS,
    );
    return () => clearTimeout(timer);
  }, [options]);

  const copy = () => {
    void actions.copy(password);
    void saveSettings((current) => rememberGenerated(current, password)).catch(() => undefined);
  };

  const words = options.kind === 'passphrase';

  return (
    <View style={styles.panel}>
      <Text variant="title" selectable accessibilityLiveRegion="polite">
        {password}
      </Text>
      <Strength score={score} />
      <View style={styles.actions}>
        {onUse ? (
          <Button label={t.use} onPress={() => onUse(password)} />
        ) : (
          <Button label={t.copy} onPress={copy} />
        )}
        <Button
          label={t.another}
          variant="mist"
          onPress={() => setPassword(generate(options, language))}
        />
        {onSaveAsLogin ? (
          <Button label={t.saveAsLogin} variant="mist" onPress={() => onSaveAsLogin(password)} />
        ) : null}
      </View>
      <Segments
        label={t.type}
        value={options.kind}
        onChange={(kind) => change({ kind })}
        options={[
          { value: 'passphrase', label: t.words },
          { value: 'password', label: t.characters },
        ]}
      />
      <Slider
        label={words ? t.wordCount(options.words) : t.characterCount(options.length)}
        value={words ? options.words : options.length}
        min={words ? 3 : 8}
        max={words ? 12 : 128}
        onChange={(value) => change(words ? { words: value } : { length: value })}
      />
      {words ? (
        <>
          <Segments
            label={t.language}
            value={options.wordList ?? language}
            onChange={(wordList) => change({ wordList })}
            options={[
              { value: 'en', label: t.english },
              { value: 'fr', label: t.french },
            ]}
          />
          <Segments
            label={t.separator}
            value={options.separator}
            onChange={(separator) => change({ separator })}
            options={SEPARATORS.map((value) => ({ value, label: t.separators[value] }))}
          />
          <SettingRow
            title={t.capitalize}
            value={options.capitalize}
            onChange={(capitalize) => change({ capitalize })}
          />
          <SettingRow
            title={t.number}
            value={options.includeNumber}
            onChange={(includeNumber) => change({ includeNumber })}
          />
        </>
      ) : (
        <>
          {SETS.map((set) => (
            <SettingRow
              key={set}
              title={t[set]}
              value={options[set]}
              disabled={lastSet(options) === set}
              onChange={() => change(toggleSet(options, set))}
            />
          ))}
          <SettingRow
            title={t.similar}
            detail={t.similarHint}
            value={options.avoidAmbiguous}
            onChange={(avoidAmbiguous) => change({ avoidAmbiguous })}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 16, paddingHorizontal: 8, paddingBottom: 16 },
  actions: { gap: 8 },
});
