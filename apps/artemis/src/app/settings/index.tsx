import {
  DEFAULT_EFFORT,
  type Effort,
  MAX_INSTRUCTIONS_LENGTH,
  type Preferences,
} from '@ismou-workspace/artemis-contracts';
import {
  Alert,
  Brain,
  Button,
  ChoiceList,
  Field,
  messages,
  Panel,
  PanelScroll,
  PuzzlePiece,
  RowSkeleton,
  Screen,
  SettingsGroup,
  SettingsRow,
  ShieldCheck,
  Stack,
  SwitchRow,
  showToast,
  TextArea,
  UserCircle,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { savePreferences } from '../../api/artemis';
import { keys, usePreferences, useServices } from '../../api/queries';
import { effortChoices } from '../../features/chat/message-composer';
import { texts } from '../../texts';

const t = texts.settings;

/** How Artemis answers the account: its instructions, its memory, its effort. */
function PreferencesForm({ preferences }: { preferences: Preferences }) {
  const client = useQueryClient();
  const p = t.preferences;
  const [instructions, setInstructions] = useState(preferences.instructions);
  const [memory, setMemory] = useState(preferences.memory);
  const [effort, setEffort] = useState<Effort>(preferences.effort ?? DEFAULT_EFFORT);
  const [saving, setSaving] = useState(false);
  const tooLong = instructions.trim().length > MAX_INSTRUCTIONS_LENGTH;

  useEffect(() => {
    setInstructions(preferences.instructions);
    setMemory(preferences.memory);
    setEffort(preferences.effort);
  }, [preferences]);

  const save = () => {
    setSaving(true);
    savePreferences({ instructions: instructions.trim(), memory, effort })
      .then((saved) => {
        client.setQueryData(keys.preferences, saved);
        showToast(p.saved, 'success');
      })
      .catch(() => showToast(p.saveFailed, 'danger'))
      .finally(() => setSaving(false));
  };

  return (
    <Stack gap="lg">
      <Field
        label={p.instructions}
        hint={p.instructionsHint}
        error={tooLong ? p.instructionsTooLong(MAX_INSTRUCTIONS_LENGTH) : undefined}
      >
        <TextArea
          accessibilityLabel={p.instructions}
          placeholder={p.instructionsPlaceholder}
          lines={5}
          value={instructions}
          onChangeText={setInstructions}
        />
      </Field>
      <SwitchRow
        title={p.memory}
        description={p.memoryHint}
        value={memory}
        onValueChange={setMemory}
      />
      <Field label={p.effort} hint={p.effortHint}>
        <ChoiceList choices={effortChoices} value={effort} onChange={setEffort} />
      </Field>
      <Button label={texts.phone.screens.save} loading={saving} disabled={tooLong} onPress={save} />
    </Stack>
  );
}

/** The settings: the account's preferences, then its memory, its skills, the services, the account. */
export default function Settings() {
  const router = useRouter();
  const preferences = usePreferences();
  // Only administrators read the services.
  const administrator = useServices().isSuccess;

  return (
    <Screen title={t.title} onBack={() => router.back()}>
      <Panel>
        <PanelScroll>
          {preferences.data ? (
            <PreferencesForm preferences={preferences.data} />
          ) : preferences.error ? (
            <Alert
              tone="danger"
              icon={WarningCircle}
              title={t.preferences.loadFailed}
              description={preferences.error.message}
              action={
                <Button
                  label={messages.tryAgain}
                  size="sm"
                  variant="outline"
                  onPress={() => void preferences.refetch()}
                />
              }
            />
          ) : (
            <RowSkeleton />
          )}
          <SettingsGroup>
            <SettingsRow
              icon={Brain}
              title={t.tabs.memory}
              description={t.memory.description}
              onPress={() => router.push('/settings/memory')}
            />
            <SettingsRow
              icon={PuzzlePiece}
              title={t.tabs.skills}
              description={t.skills.emptyDescription}
              onPress={() => router.push('/settings/skills')}
            />
            {administrator ? (
              <SettingsRow
                icon={ShieldCheck}
                title={t.tabs.administration}
                description={t.services.description}
                onPress={() => router.push('/settings/admin')}
              />
            ) : null}
            <SettingsRow
              icon={UserCircle}
              title={texts.phone.account}
              onPress={() => router.push('/account')}
            />
          </SettingsGroup>
        </PanelScroll>
      </Panel>
    </Screen>
  );
}
