import {
  AGENT_FORMS,
  type Agent,
  type AgentColor,
  type AgentFormId,
  AgentInputSchema,
  MAX_AGENT_INSTRUCTIONS_LENGTH,
  MAX_AGENT_NAME_LENGTH,
} from '@ismou-workspace/artemis-contracts';
import { useDeleteAgent, useSaveAgent } from '@ismou-workspace/artemis-contracts/client';
import {
  AGENT_COLOR_HEX,
  Button,
  ColorSwatches,
  confirm,
  Field,
  FormSection,
  notifyFailure,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { closePanel, isShown, openPanel, spatialState } from '@/spatial/store';
import { useMessages } from '@/translations';
import { AgentMascot } from './agent-mascot';

/**
 * An agent's form: its name, colour and form, then what it is told to be and do. Saved, a new agent
 * opens in the panel; an edited one keeps its conversation. Its delete button is there for an agent
 * that exists.
 */
export function AgentForm({ agent }: { agent?: Agent }) {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const save = useSaveAgent();
  const remove = useDeleteAgent();
  const [name, setName] = useState(agent?.name ?? '');
  const [color, setColor] = useState<AgentColor>(agent?.color ?? 'violet');
  const [form, setForm] = useState<AgentFormId>(agent?.form ?? 'blob');
  const [instructions, setInstructions] = useState(agent?.instructions ?? '');
  const [errors, setErrors] = useState<{ name?: string; instructions?: string }>({});
  const busy = save.isPending || remove.isPending;

  const submit = () => {
    const parsed = AgentInputSchema.safeParse({ name, color, form, instructions });
    if (!parsed.success) {
      const issues = parsed.error.issues;
      setErrors({
        name: issues.some((issue) => issue.path[0] === 'name')
          ? t.agents.form.invalidName(MAX_AGENT_NAME_LENGTH)
          : undefined,
        instructions: issues.some((issue) => issue.path[0] === 'instructions')
          ? t.agents.form.invalidInstructions(MAX_AGENT_INSTRUCTIONS_LENGTH)
          : undefined,
      });
      return;
    }
    setErrors({});
    save.mutate(
      { agent, input: parsed.data },
      {
        onSuccess: (saved) => {
          if (!agent) openPanel({ kind: 'agent', agentId: saved.id });
          router.back();
        },
        onError: (error) => notifyFailure(t.agents.form.failed, error),
      },
    );
  };

  const askDelete = () => {
    if (!agent) return;
    confirm({
      title: t.agents.delete.title(agent.name),
      message: t.agents.delete.description,
      confirmLabel: shared.common.delete,
      cancelLabel: shared.common.cancel,
      onConfirm: () =>
        remove.mutate(agent.id, {
          onSuccess: () => {
            if (isShown({ kind: 'agent', agentId: agent.id }, spatialState().panel)) closePanel();
            router.back();
          },
          onError: (error) => notifyFailure(t.agents.delete.failed, error),
        }),
    });
  };

  return (
    <KeyboardAwareScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.form}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.preview}>
        <AgentMascot look={{ color, form }} size={104} label={name || t.agents.form.name} />
      </View>
      <Field
        label={t.agents.form.name}
        value={name}
        onChangeText={setName}
        maxLength={MAX_AGENT_NAME_LENGTH}
        editable={!busy}
        error={errors.name}
        returnKeyType="done"
      />
      <FormSection title={t.agents.form.color}>
        <ColorSwatches
          swatches={AGENT_COLOR_HEX}
          value={color}
          onChange={setColor}
          labelOf={(value) => t.agents.form.colors[value]}
          disabled={busy}
        />
      </FormSection>
      <FormSection title={t.agents.form.form}>
        <View style={styles.forms}>
          {AGENT_FORMS.map((entry) => {
            const selected = entry.id === form;
            return (
              <Pressable
                key={entry.id}
                onPress={() => setForm(entry.id)}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityLabel={t.agents.form.forms[entry.id]}
                accessibilityState={{ selected, disabled: busy }}
                style={[
                  styles.formCell,
                  { borderColor: selected ? colors.accent : colors.border },
                  selected && { backgroundColor: colors.surface },
                ]}
              >
                <AgentMascot look={{ color, form: entry.id }} size={52} />
                <Text style={[styles.formName, { color: colors.muted }]}>
                  {t.agents.form.forms[entry.id]}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </FormSection>
      <Field
        label={t.agents.form.instructions}
        hint={t.agents.form.instructionsHint}
        value={instructions}
        onChangeText={setInstructions}
        multiline
        editable={!busy}
        error={errors.instructions}
        placeholder={t.agents.form.instructionsPlaceholder}
      />
      <Button label={shared.common.save} onPress={submit} busy={save.isPending} disabled={busy} />
      {agent ? (
        <Button
          label={shared.common.delete}
          tone="destructive"
          onPress={askDelete}
          busy={remove.isPending}
          disabled={busy}
        />
      ) : null}
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  form: { gap: 20, padding: 16 },
  preview: { alignItems: 'center', paddingVertical: 8 },
  forms: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  formCell: {
    width: '31%',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 10,
  },
  formName: { fontSize: 12 },
});
