import type { Agent } from '@ismou-workspace/artemis-contracts';
import { Text, useColors } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { AgentMascot } from './agent-mascot';

export interface AgentRowProps {
  agent: Agent;
  /** The agent's conversation is the one in the panel. */
  active: boolean;
  /** The home's rows are larger than the sidebar's. */
  size?: 'large' | 'small';
  onPress: () => void;
  onLongPress?: () => void;
}

/**
 * An agent as a row: its mascot in its colour, its name, and what it is doing: an answer being
 * written, a new answer nobody read, or when it last changed.
 */
export function AgentRow({ agent, active, size = 'large', onPress, onLongPress }: AgentRowProps) {
  const colors = useColors();
  const t = useMessages();
  const locale = useLocale();
  const mascotSize = size === 'large' ? 44 : 28;
  const unread = !agent.running && agent.unread;
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
  const detail = agent.running
    ? t.agents.running
    : unread
      ? t.agents.unread
      : day.format(new Date(agent.updatedAt));
  const mark = agent.running ? t.agents.running : unread ? t.agents.unread : undefined;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="link"
      accessibilityLabel={mark ? `${agent.name}, ${mark}` : agent.name}
      accessibilityState={{ selected: active }}
      style={[
        styles.row,
        size === 'small' && styles.rowSmall,
        active && { backgroundColor: colors.surfaceStrong },
      ]}
    >
      <AgentMascot look={agent} size={mascotSize} thinking={agent.running} />
      <View style={styles.texts}>
        <Text numberOfLines={1} style={size === 'large' ? styles.title : styles.titleSmall}>
          {agent.name}
        </Text>
        {size === 'large' ? (
          <Text numberOfLines={1} style={[styles.detail, { color: colors.muted }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      {agent.running ? (
        <ActivityIndicator size="small" color={colors.muted} />
      ) : unread ? (
        <View style={[styles.unread, { backgroundColor: colors.accent }]} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  rowSmall: { gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: 16, fontWeight: '500' },
  titleSmall: { fontSize: 15 },
  detail: { fontSize: 13 },
  unread: { width: 8, height: 8, borderRadius: 4 },
});
