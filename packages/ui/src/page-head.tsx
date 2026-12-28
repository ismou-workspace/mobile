import { useSharedMessages } from '@ismou-workspace/translations/react';
import { ArrowLeftIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from './icon-button';
import { Text } from './text';

/** A thing's name in place of the words: back and actions above, the name across. */
export function PageHead({
  title,
  path,
  sentence,
  onBack,
  actions,
}: {
  title: string;
  path?: string;
  sentence?: string;
  onBack: () => void;
  /** Two at most, the rest in a menu. */
  actions?: ReactNode;
}) {
  const t = useSharedMessages().common;
  return (
    <View style={styles.head}>
      <View style={styles.top}>
        <IconButton icon={ArrowLeftIcon} label={t.back} variant="white" onPress={onBack} />
        <View style={styles.actions}>{actions}</View>
      </View>
      <View style={styles.texts}>
        {path ? <Text variant="small">{path}</Text> : null}
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {sentence ? <Text variant="small">{sentence}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: 8, paddingBottom: 8, gap: 8 },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  actions: { flexDirection: 'row', gap: 4 },
  texts: { paddingHorizontal: 8 },
});
