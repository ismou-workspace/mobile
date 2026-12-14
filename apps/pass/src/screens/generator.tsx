import {
  Banner,
  Button,
  ChoiceSheet,
  CopyRow,
  FormSection,
  ListRow,
  notify,
  SegmentedControl,
  type SegmentedOption,
  Stepper,
  Switch,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { copyText } from '../clipboard';
import {
  DEFAULT_GENERATOR_OPTIONS,
  GENERATOR_LENGTH,
  GENERATOR_WORDS,
  type GeneratorKind,
  type GeneratorOptions,
  generate,
  SEPARATORS,
  strengthOf,
} from '../domain/generator';
import { DEFAULT_SETTINGS, patchSettings } from '../domain/settings';
import { cryptoRandomInt } from '../random';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';
import { useVaultSettings } from '../vault/use-vault';
import { useVault } from '../vault/vault-gate';

type ClassOption = 'uppercase' | 'lowercase' | 'digits' | 'symbols' | 'avoidAmbiguous';
type WordOption = 'capitalize' | 'includeNumber';
type Separator = (typeof SEPARATORS)[number];

const CLASSES: readonly ClassOption[] = [
  'uppercase',
  'lowercase',
  'digits',
  'symbols',
  'avoidAmbiguous',
];

const WORD_OPTIONS: readonly WordOption[] = ['capitalize', 'includeNumber'];

/**
 * The generator: a password of the length and the classes picked, or a passphrase of words (Pass's
 * words, from EFF's list), drawn from the platform's random source. The choices are kept in the
 * vault's settings, so the next time is the same.
 */
export function GeneratorScreen() {
  const colors = useColors();
  const t = useMessages();
  const { status } = useVault();
  const { raw, settings, reload } = useVaultSettings(status?.state === 'unlocked');
  const [options, setOptions] = useState<GeneratorOptions | null>(null);
  const [password, setPassword] = useState(() =>
    generate(DEFAULT_GENERATOR_OPTIONS, cryptoRandomInt),
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [choosingSeparator, setChoosingSeparator] = useState(false);

  // The saved choices, once read: a new password from them.
  useEffect(() => {
    if (settings && options === null) {
      setOptions(settings.generator);
      setPassword(generate(settings.generator, cryptoRandomInt));
    }
  }, [settings, options]);

  const current = options ?? DEFAULT_GENERATOR_OPTIONS;
  const strength = strengthOf(current);
  const kinds: readonly SegmentedOption<GeneratorKind>[] = [
    { value: 'password', label: t.generator.characters },
    { value: 'passphrase', label: t.generator.words },
  ];

  const change = (next: GeneratorOptions) => {
    setOptions(next);
    setPassword(generate(next, cryptoRandomInt));
    if (raw === null) return;
    const base = settings ?? DEFAULT_SETTINGS;
    setFailure(null);
    vault
      .saveSettings(patchSettings(raw, { ...base, generator: next }))
      .then(() => reload())
      .catch(() => setFailure(t.settings.saveFailed));
  };

  const toggle = (name: ClassOption | WordOption, value: boolean) =>
    change({ ...current, [name]: value });

  const copy = (value: string) => {
    copyText(value)
      .then(() => notify(t.generator.copied))
      .catch(() => notify(t.item.actionFailed));
  };

  const passphrase = current.kind === 'passphrase';

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: t.generator.title }} />
      <SegmentedControl
        options={kinds}
        value={current.kind}
        onChange={(kind) => change({ ...current, kind })}
      />
      <CopyRow
        label={passphrase ? t.generator.passphrase : t.generator.password}
        value={password}
        copyLabel={t.item.copy}
        onCopy={copy}
      />
      <Text style={[styles.strength, { color: colors.muted }]}>
        {`${t.generator.strength}: ${t.generator.strengthLevel[strength.level]}, ${t.generator.bits(strength.bits)}`}
      </Text>
      <Button
        label={t.generator.again}
        tone="secondary"
        onPress={() => setPassword(generate(current, cryptoRandomInt))}
      />

      {passphrase ? (
        <FormSection title={t.generator.words} footer={t.generator.wordsRule}>
          <Stepper
            value={current.words}
            min={GENERATOR_WORDS.min}
            max={GENERATOR_WORDS.max}
            label={t.generator.wordCount}
            decreaseLabel={t.generator.fewerWords}
            increaseLabel={t.generator.moreWords}
            onChange={(words) => change({ ...current, words })}
          />
          <ListRow
            title={t.generator.separator}
            description={t.generator.separators[current.separator as Separator]}
            chevron
            onPress={() => setChoosingSeparator(true)}
          />
          {WORD_OPTIONS.map((name) => (
            <ListRow
              key={name}
              title={t.generator[name]}
              trailing={
                <Switch
                  value={current[name]}
                  label={t.generator[name]}
                  onValueChange={(value) => toggle(name, value)}
                />
              }
            />
          ))}
        </FormSection>
      ) : (
        <FormSection title={t.generator.characters} footer={t.generator.rule}>
          <Stepper
            value={current.length}
            min={GENERATOR_LENGTH.min}
            max={GENERATOR_LENGTH.max}
            label={t.generator.length}
            decreaseLabel={t.generator.shorter}
            increaseLabel={t.generator.longer}
            onChange={(length) => change({ ...current, length })}
          />
          {CLASSES.map((name) => (
            <ListRow
              key={name}
              title={t.generator[name]}
              trailing={
                <Switch
                  value={current[name]}
                  label={t.generator[name]}
                  onValueChange={(value) => toggle(name, value)}
                />
              }
            />
          ))}
        </FormSection>
      )}

      {failure ? <Banner tone="danger" message={failure} /> : null}

      <ChoiceSheet
        visible={choosingSeparator}
        title={t.generator.separator}
        options={SEPARATORS.map((separator) => ({
          label: t.generator.separators[separator],
          tone: current.separator === separator ? 'primary' : 'secondary',
          onPress: () => {
            setChoosingSeparator(false);
            change({ ...current, separator });
          },
        }))}
        onClose={() => setChoosingSeparator(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 16 },
  strength: { fontSize: 13 },
});
