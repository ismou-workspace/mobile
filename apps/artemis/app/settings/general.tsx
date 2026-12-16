import { MAX_INSTRUCTIONS_LENGTH, type Preferences } from '@ismou-workspace/artemis-contracts';
import { usePreferences, useSavePreferences } from '@ismou-workspace/artemis-contracts/client';
import {
  Button,
  EmptyState,
  Field,
  ListRow,
  Loading,
  notify,
  Switch,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useState } from 'react';
import { notifyFailure } from '@/settings/confirm';
import { SettingsPage, SettingsSection } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/** How the account likes Artemis: what it should know, and whether it remembers. */
function PreferencesForm({ preferences }: { preferences: Preferences }) {
  const t = useMessages().settings.preferences;
  const shared = useSharedMessages();
  const save = useSavePreferences();
  const [instructions, setInstructions] = useState(preferences.instructions);
  const [memory, setMemory] = useState(preferences.memory);
  const tooLong = instructions.trim().length > MAX_INSTRUCTIONS_LENGTH;

  const submit = () =>
    // The effort stays as it is: the phone doesn't choose it.
    save.mutate(
      { ...preferences, instructions: instructions.trim(), memory },
      {
        onSuccess: () => notify(t.saved),
        onError: (error) => notifyFailure(t.saveFailed, error),
      },
    );

  return (
    <SettingsSection title={t.title} description={t.description}>
      <Field
        label={t.instructions}
        hint={t.instructionsHint}
        error={tooLong ? t.instructionsTooLong(MAX_INSTRUCTIONS_LENGTH) : undefined}
        placeholder={t.instructionsPlaceholder}
        value={instructions}
        onChangeText={setInstructions}
        multiline
      />
      <ListRow
        title={t.memory}
        description={t.memoryHint}
        onPress={() => setMemory(!memory)}
        trailing={<Switch value={memory} onValueChange={setMemory} label={t.memory} />}
      />
      <Button
        label={shared.common.save}
        onPress={submit}
        busy={save.isPending}
        disabled={tooLong}
      />
    </SettingsSection>
  );
}

/** The settings' general page: the account's preferences. */
export default function GeneralSettingsScreen() {
  const t = useMessages().settings.preferences;
  const shared = useSharedMessages();
  const preferences = usePreferences();

  if (preferences.isPending) return <Loading label={shared.common.loading} />;
  if (preferences.isError) {
    return (
      <EmptyState
        title={t.loadFailed}
        description={preferences.error.message}
        action={{ label: shared.common.retry, onPress: () => void preferences.refetch() }}
      />
    );
  }
  return (
    <SettingsPage>
      <PreferencesForm preferences={preferences.data} />
    </SettingsPage>
  );
}
