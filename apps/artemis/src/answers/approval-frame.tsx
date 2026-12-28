import type { Approval, ApprovalOutcome, Wait } from '@ismou-workspace/artemis-contracts';
import { useApproval } from '@ismou-workspace/artemis-contracts/client';
import { colors, radii, Text } from '@ismou-workspace/mobile-ui';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { useOpenWeb } from '@/web';
import { AppMark } from './app-mark';
import { approvalWords } from './approval-title';

export type ApprovalWait = Extract<Wait, { kind: 'approval' }>;

export interface ApprovalProps {
  conversationId: string;
  wait: ApprovalWait;
  /** How it ended; `null` while it waits. */
  outcome: ApprovalOutcome | null;
}

/** Answering an approval; `edit` leads to the draft on the web. */
export function useAnswerApproval({ conversationId, wait }: ApprovalProps) {
  const openWeb = useOpenWeb();
  const { decide, pending, failed } = useApproval(conversationId, wait);
  return {
    pending,
    failed,
    answer: (decision: Parameters<typeof decide>[0]) =>
      void decide(decision).then((result) => {
        if (result?.goTo) openWeb(result.goTo);
      }),
  };
}

/** A thing to agree to: its app, its title, then what is asked; folded once ended. */
export function ApprovalFrame({
  approval,
  outcome,
  failed,
  heading,
  children,
}: {
  approval: Approval;
  outcome: ApprovalOutcome | null;
  failed: boolean;
  heading: string;
  children: ReactNode;
}) {
  const t = useMessages().approval;
  return (
    <View
      style={styles.frame}
      accessibilityLabel={approvalWords(approval, t).title(approval.title)}
    >
      <View style={styles.about}>
        <AppMark id={approval.app.id} name={approval.app.name} iconUrl={approval.app.iconUrl} />
        <Text variant="small">{t.in(approval.typeName, approval.app.name)}</Text>
      </View>
      <Text style={styles.title} accessibilityLiveRegion="polite">
        {heading}
      </Text>
      {outcome === null ? (
        <>
          {children}
          <Text variant="small">{t.expires}</Text>
          {failed ? (
            <Text variant="small" accessibilityLiveRegion="assertive">
              {t.notSent}
            </Text>
          ) : null}
        </>
      ) : (
        <Text variant="small">{t.outcomes[outcome]}</Text>
      )}
    </View>
  );
}

/** What changes, the old value struck. */
export function ApprovalRows({ rows }: { rows: Approval['rows'] }) {
  const empty = useMessages().approval.empty;
  return rows.map(({ label, before, after }) => (
    <View key={label}>
      <Text variant="small">{label}</Text>
      {before === null ? null : <Text style={styles.before}>{before}</Text>}
      <Text>{after ?? empty}</Text>
    </View>
  ));
}

export const approvalStyles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
});

const styles = StyleSheet.create({
  frame: {
    alignSelf: 'stretch',
    gap: 12,
    padding: 16,
    borderRadius: radii.box,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
  },
  about: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontWeight: '600', fontSize: 18 },
  before: { color: colors.grey, textDecorationLine: 'line-through' },
});
