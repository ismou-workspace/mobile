import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconButton } from '../components/button';
import { Text } from '../components/text';
import { messages } from '../i18n';
import { CaretLeft, CaretRight, type Icon } from '../icons';
import { radius, space, useTheme } from '../theme/theme';

export type ChatMessageProps = {
  /**
   * Who wrote it: a person's message sits in a bubble on the end side, the assistant's reads as
   * the page itself, across the column.
   */
  author: 'person' | 'assistant';
  /** Under it: its `MessageActions`. */
  footer?: ReactNode;
  /** The message people came to (a search's result): ringed in the primary. */
  highlighted?: boolean;
  /** A long press on it: its menu (copy, edit). */
  onLongPress?: () => void;
  children: ReactNode;
};

/** One message of a conversation. */
export function ChatMessage({
  author,
  footer,
  highlighted = false,
  onLongPress,
  children,
}: ChatMessageProps) {
  const { primary } = useTheme();
  const person = author === 'person';
  return (
    <Pressable
      onLongPress={onLongPress}
      disabled={!onLongPress}
      style={[
        styles.message,
        person && styles.person,
        highlighted && { borderColor: primary.light, borderWidth: 2 },
      ]}
    >
      <View style={[styles.content, person && styles.personContent]}>{children}</View>
      {footer}
    </Pressable>
  );
}

/** What a person wrote, in their bubble: plain text, lines kept. */
export function ChatBubble({ children }: { children: string }) {
  const { ink } = useTheme();
  return (
    <View style={[styles.bubble, { backgroundColor: ink.muted }]}>
      <Text variant="body" selectable>
        {children}
      </Text>
    </View>
  );
}

/** The actions on a message (copy, edit, write again) and its `BranchPicker`, in one quiet row. */
export function MessageActions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>;
}

/** An icon button of `MessageActions`. */
export function MessageAction({
  icon,
  label,
  onPress,
  disabled,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return <IconButton icon={icon} label={label} size="sm" onPress={onPress} disabled={disabled} />;
}

export type BranchPickerProps = {
  /** The version shown, from 1. */
  index: number;
  count: number;
  onPrevious: () => void;
  onNext: () => void;
  disabled?: boolean;
};

/** Which version of a message shows, and the way to the others: ‹ 2 / 3 ›. */
export function BranchPicker({ index, count, onPrevious, onNext, disabled }: BranchPickerProps) {
  if (count < 2) return null;
  return (
    <View style={styles.branches}>
      <IconButton
        icon={CaretLeft}
        label={messages.chat.previousVersion}
        size="sm"
        disabled={disabled || index <= 1}
        onPress={onPrevious}
      />
      <Text variant="caption" tone="muted">
        {messages.chat.version(index, count)}
      </Text>
      <IconButton
        icon={CaretRight}
        label={messages.chat.nextVersion}
        size="sm"
        disabled={disabled || index >= count}
        onPress={onNext}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  message: { gap: space.xs, borderRadius: radius.xl, borderColor: 'transparent', borderWidth: 2 },
  person: { alignItems: 'flex-end' },
  content: { gap: space.md, minWidth: 0 },
  personContent: { maxWidth: '86%', alignItems: 'flex-end', gap: space.sm },
  bubble: { borderRadius: radius.xl, paddingHorizontal: space.md, paddingVertical: 10 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  branches: { flexDirection: 'row', alignItems: 'center' },
});
