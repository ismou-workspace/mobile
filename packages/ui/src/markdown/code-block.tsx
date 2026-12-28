import { useSharedMessages } from '@ismou-workspace/translations/react';
import { setStringAsync } from 'expo-clipboard';
import { CheckIcon, CopyIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import type { ThemedToken } from 'shiki/core';
import { Text } from '../text';
import { colors } from '../tokens';
import { highlightCode } from './highlight';

/** How long "Copied" shows. */
const COPIED_MS = 1500;

/** The highlighted lines of a block once ready; `undefined` while plain or without a grammar. */
function useHighlightedLines(code: string, language: string, enabled: boolean) {
  const key = `${language}|${code}`;
  const [state, setState] = useState<{ key: string; lines: ThemedToken[][] }>();
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    highlightCode(code, language).then(
      (lines) => {
        if (current && lines) setState({ key, lines });
      },
      // A grammar that fails to load leaves the block plain: the code is still there.
      () => {},
    );
    return () => {
      current = false;
    };
  }, [key, code, language, enabled]);
  return enabled && state?.key === key ? state.lines : undefined;
}

/**
 * A block of code: its language and a copy button on a header row, the code in a monospace block
 * scrolling sideways, highlighted unless it is still being written (`streaming`).
 */
export function HighlightedCode({
  code,
  language = '',
  streaming = false,
  onLongPress,
}: {
  code: string;
  language?: string;
  streaming?: boolean;
  /** A long press on the block: the message's. */
  onLongPress?: () => void;
}) {
  const shared = useSharedMessages();
  const text = code.replace(/\n$/, '');
  const fence = language.trim().toLowerCase();
  const lines = useHighlightedLines(text, fence, !streaming);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    await setStringAsync(text);
    setCopied(true);
  };

  return (
    <View style={[styles.box, { borderColor: colors.line, backgroundColor: colors.mist }]}>
      <View style={[styles.header, { borderColor: colors.line }]}>
        <Text style={[styles.language, { color: colors.grey }]}>{fence}</Text>
        <Pressable
          onPress={() => void copy()}
          accessibilityRole="button"
          accessibilityLabel={shared.common.copy}
          hitSlop={8}
        >
          {copied ? (
            <CheckIcon size={16} color={colors.grey} />
          ) : (
            <CopyIcon size={16} color={colors.grey} />
          )}
        </Pressable>
      </View>
      <ScrollView horizontal>
        <Pressable onLongPress={onLongPress} style={styles.body}>
          <Text style={[styles.code, styles.noShrink, { color: colors.ink }]}>
            {lines
              ? lines.map((line, row) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a line's place is its identity
                  <Text key={row} style={styles.code}>
                    {line.map((token, column) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: a token's place is its identity
                      <Text key={column} style={[styles.code, { color: token.color }]}>
                        {token.content}
                      </Text>
                    ))}
                    {row < lines.length - 1 ? '\n' : ''}
                  </Text>
                ))
              : text}
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  language: { fontSize: 12, fontWeight: '500' },
  // The code keeps its own width (a line is never wrapped, the row scrolls): a row that shrank to
  // nothing would wrap it letter by letter, to a height with no end.
  body: { padding: 14, flexShrink: 0, minWidth: '100%' },
  noShrink: { flexShrink: 0 },
  code: { fontFamily: 'monospace', fontSize: 13, lineHeight: 20 },
});
