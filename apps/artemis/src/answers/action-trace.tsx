import type { ActionTrace as Trace } from '@ismou-workspace/artemis-contracts';
import { useUndoTrace } from '@ismou-workspace/artemis-contracts/client';
import { Link, Text, useToast } from '@ismou-workspace/mobile-ui';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { useOpenWeb } from '@/web';
import { AppMark } from './app-mark';

/** What an answer did: see it where it is, or take it back. */
export function ActionTrace({ conversationId, trace }: { conversationId: string; trace: Trace }) {
  const t = useMessages().trace;
  const openWeb = useOpenWeb();
  const toast = useToast();
  const { undo, pending } = useUndoTrace(conversationId);
  const last = useRef(trace.undo);

  useEffect(() => {
    if (trace.undo === 'refused' && last.current !== 'refused') toast({ message: t.undoRefused });
    last.current = trace.undo;
  }, [trace.undo, toast, t]);

  const undone = trace.undo === 'done';
  const { url } = trace;
  return (
    <View style={styles.line}>
      <AppMark id={trace.appId} name={trace.appId} size={24} />
      <Text variant="small" style={[styles.text, undone && styles.struck]}>
        {trace.text}
      </Text>
      {undone ? <Text variant="small">{t.undone}</Text> : null}
      {url && !undone ? <Link label={t.view} onPress={() => openWeb(url)} /> : null}
      {trace.undo === 'available' || trace.undo === 'running' ? (
        <Link
          label={t.undo}
          onPress={() => {
            if (!pending && trace.undo === 'available') undo(trace.toolUseId);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, flexWrap: 'wrap' },
  text: { flexShrink: 1 },
  struck: { textDecorationLine: 'line-through' },
});
