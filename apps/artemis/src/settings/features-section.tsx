import {
  type Feature,
  FeatureProviderSchema,
  type FeatureSetting,
  type ModelPrice,
  ReasoningChoiceSchema,
} from '@ismou-workspace/artemis-contracts';
import {
  useFeatures,
  useModelSettings,
  useSelectFeature,
  useSelectModel,
} from '@ismou-workspace/artemis-contracts/client';
import {
  ActionSheet,
  ActionSheetOption,
  ListRow,
  Loading,
  notify,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { BrainIcon, CpuIcon, PlugsIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { useMessages } from '../translations';
import { notifyFailure } from './confirm';
import { SettingsSection } from './settings-page';

interface Choice {
  value: string;
  label: string;
  description?: string;
}

/** A feature, those that can do it, and the one that does. */
interface Row {
  feature: 'chat' | 'reasoning' | Feature;
  value: string | undefined;
  choices: Choice[];
  choose: (value: string) => void;
}

/**
 * Who does what, among the providers set up: the model that answers new conversations (a
 * conversation keeps the one it started with), and the provider of each other feature. A row
 * tapped opens the sheet of those that can.
 */
export function FeaturesSection() {
  const t = useMessages().settings.features;
  const providerNames = useMessages().settings.providers.names;
  const shared = useSharedMessages();
  const colors = useColors();
  const { height } = useWindowDimensions();
  const models = useModelSettings();
  const features = useFeatures();
  const selectModel = useSelectModel();
  const selectFeature = useSelectFeature();
  // Kept while its sheet slides away.
  const [chosen, setChosen] = useState<Row['feature']>('chat');
  const [open, setOpen] = useState(false);

  const done = {
    onSuccess: () => notify(t.saved),
    onError: (error: Error) => notifyFailure(t.saveFailed, error),
  };

  const chatModels = models.data?.models.filter((model) => model.role === 'chat') ?? [];
  // The model of new conversations: the one chosen, else the first.
  const chat =
    chatModels.find((model) => model.ref === models.data?.selected.chat) ?? chatModels[0];

  const rows: Row[] =
    models.data && features.data
      ? [
          {
            feature: 'chat',
            value: models.data.selected.chat ?? undefined,
            choices: chatModels.map((model) => ({
              value: model.ref,
              label: model.name,
              description: [
                providerNames[model.provider],
                model.price && t.price(model.price as ModelPrice),
              ]
                .filter(Boolean)
                .join(' · '),
            })),
            choose: (chat) => selectModel.mutate({ chat }, done),
          },
          // How hard that model reasons, when it can be told.
          ...(chat && chat.reasoningChoices.length > 0
            ? [
                {
                  feature: 'reasoning' as const,
                  value: chat.reasoning,
                  choices: chat.reasoningChoices.map((choice) => ({
                    value: choice,
                    label: t.levels[choice],
                  })),
                  choose: (value: string) =>
                    selectModel.mutate(
                      { reasoning: { ref: chat.ref, level: ReasoningChoiceSchema.parse(value) } },
                      done,
                    ),
                },
              ]
            : []),
          ...features.data.map(
            ({ feature, providers, selected }: FeatureSetting): Row => ({
              feature,
              value: selected ?? undefined,
              choices: providers.map((provider) => ({
                value: provider,
                label: provider === 'builtin' ? t.builtin : providerNames[provider],
              })),
              choose: (value) =>
                selectFeature.mutate(
                  { feature, provider: FeatureProviderSchema.parse(value) },
                  done,
                ),
            }),
          ),
        ]
      : [];
  const row = rows.find((entry) => entry.feature === chosen);
  const current = ({ choices, value }: Row) =>
    choices.find((choice) => choice.value === value) ?? choices[0];

  const error = models.error ?? features.error;
  return (
    <SettingsSection title={t.title} description={t.description}>
      {error ? (
        <Text style={[styles.failed, { color: colors.danger }]}>
          {`${t.loadFailed}: ${error.message}`}
        </Text>
      ) : rows.length === 0 ? (
        <Loading label={shared.common.loading} />
      ) : (
        rows.map((entry) => (
          <ListRow
            key={entry.feature}
            title={`${t.names[entry.feature]}: ${current(entry)?.label ?? t.none}`}
            description={t.descriptions[entry.feature]}
            onPress={
              entry.choices.length > 0
                ? () => {
                    setChosen(entry.feature);
                    setOpen(true);
                  }
                : undefined
            }
            chevron={entry.choices.length > 0}
          />
        ))
      )}
      <ActionSheet visible={open} onClose={() => setOpen(false)}>
        {row ? (
          <ScrollView style={{ maxHeight: height * 0.6 }}>
            <Text style={styles.sheetTitle}>{t.names[row.feature]}</Text>
            {row.choices.map((choice) => (
              <ActionSheetOption
                key={choice.value}
                label={choice.label}
                description={choice.description}
                icon={
                  row.feature === 'chat'
                    ? CpuIcon
                    : row.feature === 'reasoning'
                      ? BrainIcon
                      : PlugsIcon
                }
                selected={current(row)?.value === choice.value}
                onPress={() => {
                  setOpen(false);
                  row.choose(choice.value);
                }}
              />
            ))}
          </ScrollView>
        ) : null}
      </ActionSheet>
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  failed: { fontSize: 13 },
  sheetTitle: { fontSize: 20, fontWeight: '600', paddingHorizontal: 24, paddingBottom: 8 },
});
