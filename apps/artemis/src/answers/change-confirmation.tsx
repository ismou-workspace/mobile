import type { ChangedField, Wait, WaitAnswer } from '@ismou-workspace/artemis-contracts';
import { answerWait } from '@ismou-workspace/artemis-contracts/client';
import { Button, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { useMutation } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';

type Confirmation = Extract<Wait, { kind: 'confirmation' }>;

type Decision = Extract<WaitAnswer, { kind: 'confirmation' }>['decision'];

/** A field's value as people read it: a text as it is, anything else as JSON. */
function shown(value: ChangedField['before'], empty: string): string {
  if (value === undefined || value === null || value === '') return empty;
  return typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * A change the assistant asks to make to one of the person's entities: what it is, each field
 * before and after, and their answer (allow it, deny it, or allow every change of the rest of
 * the answer). Any device following the answer shows it; the first answer counts, and the card
 * leaves as the wait ends.
 */
export function ChangeConfirmation({
  conversationId,
  wait,
}: {
  conversationId: string;
  wait: Confirmation;
}) {
  const colors = useColors();
  const t = useMessages().chat.confirmation;
  const locale = useLocale();
  const { change } = wait;
  const answer = useMutation({
    mutationFn: (decision: Decision) =>
      answerWait(conversationId, wait.id, { kind: 'confirmation', decision }),
  });
  const typeName = change.typeNames[locale] ?? change.typeNames.en ?? change.type;
  const about = [typeName, change.title, change.providerName].filter(Boolean).join(' · ');
  // Once answered, the answer goes on: the card leaves as the wait ends.
  const busy = answer.isPending || answer.isSuccess;
  const title = t.titles[change.operation];

  return (
    <View
      accessibilityLabel={title}
      style={[styles.card, { borderColor: colors.border, backgroundColor: colors.surface }]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <Text style={[styles.about, { color: colors.muted }]}>{about}</Text>
      </View>
      {change.fields.length > 0 ? (
        <View>
          {change.fields.map((field) => (
            <View key={field.name} style={[styles.field, { borderTopColor: colors.border }]}>
              <Text style={[styles.fieldName, { color: colors.muted }]}>{field.name}</Text>
              <Text style={styles.fieldValue}>
                {change.operation === 'create'
                  ? shown(field.after, t.empty)
                  : `${shown(field.before, t.empty)} → ${shown(field.after, t.empty)}`}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={[styles.note, { color: answer.isError ? colors.danger : colors.muted }]}>
        {answer.isError ? t.failed : t.expires}
      </Text>
      <View style={styles.decisions}>
        <Button label={t.allow} onPress={() => answer.mutate('allow')} disabled={busy} />
        <Button
          label={t.deny}
          tone="secondary"
          onPress={() => answer.mutate('deny')}
          disabled={busy}
        />
        <Button
          label={t.allowAll}
          tone="secondary"
          onPress={() => answer.mutate('allow-all')}
          disabled={busy}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 14, gap: 12 },
  header: { gap: 2 },
  title: { fontSize: 16, fontWeight: '600' },
  about: { fontSize: 13 },
  field: { gap: 2, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  fieldName: { fontSize: 12 },
  fieldValue: { fontSize: 14 },
  note: { fontSize: 12 },
  decisions: { gap: 8 },
});
