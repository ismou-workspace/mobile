import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Text as NativeText, ScrollView, StyleSheet, View } from 'react-native';
import { IconButton } from '../components/button';
import { Text } from '../components/text';
import { messages } from '../i18n';
import { Check, Copy } from '../icons';
import { radius, space, useTheme } from '../theme/theme';

/** Copies `text`; `copied` stays true a moment after. */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);
  return {
    copied,
    copy: (text: string) => {
      void Clipboard.setStringAsync(text).then(() => setCopied(true));
    },
  };
}

export type CodeBlockProps = {
  code: string;
  /** Its language, named above it. */
  language?: string;
};

/** Code, or a command's output: monospace, scrolled sideways, with its copy button. */
export function CodeBlock({ code, language }: CodeBlockProps) {
  const { ink } = useTheme();
  const { copied, copy } = useCopy();
  return (
    <View style={[styles.block, { backgroundColor: ink.muted }]}>
      <View style={styles.header}>
        <Text variant="caption" tone="muted">
          {language ?? ''}
        </Text>
        <IconButton
          icon={copied ? Check : Copy}
          label={copied ? messages.chat.copied : messages.chat.copy}
          size="sm"
          onPress={() => copy(code)}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <NativeText selectable style={[styles.code, { color: ink.foreground }]}>
          {code.replace(/\n$/, '')}
        </NativeText>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: radius.lg, paddingBottom: 12, overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 12,
    paddingRight: space.xs,
    paddingTop: space.xs,
  },
  code: { fontFamily: 'monospace', fontSize: 13, lineHeight: 20, paddingHorizontal: 12 },
});
