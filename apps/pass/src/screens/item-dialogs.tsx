import { Dialog, SecretRow, Text, tint } from '@ismou-workspace/mobile-ui';
import type { PasswordHistoryEntry } from '@ismou-workspace/pass-contracts/items';
import { useLocale } from '@ismou-workspace/translations/react';
import { StyleSheet } from 'react-native';
import { useMessages } from '../translations';

/** A password written large, its digits and symbols coloured, to type it elsewhere. */
export function LargeType({
  password,
  onClose,
  onCopy,
}: {
  password: string;
  onClose: () => void;
  onCopy: () => void;
}) {
  const t = useMessages();
  return (
    <Dialog
      visible
      onClose={onClose}
      title={t.fields.password}
      text={t.item.largeHint}
      actions={[
        { label: t.item.close, variant: 'mist', onPress: onClose },
        { label: t.item.copy, onPress: onCopy },
      ]}
    >
      <Text variant="title" selectable style={styles.large}>
        {[...password].map((character, index) => (
          <Text
            key={index}
            variant="title"
            style={
              /\d/.test(character)
                ? { color: tint('blue').ink }
                : /[^\p{L}]/u.test(character)
                  ? { color: tint('coral').ink }
                  : undefined
            }
          >
            {character}
          </Text>
        ))}
      </Text>
    </Dialog>
  );
}

export function PreviousPasswords({
  history,
  onClose,
  onCopy,
}: {
  history: readonly PasswordHistoryEntry[];
  onClose: () => void;
  onCopy: (password: string) => void;
}) {
  const t = useMessages();
  const locale = useLocale();
  return (
    <Dialog
      visible
      onClose={onClose}
      title={t.item.previousTitle}
      actions={[{ label: t.item.close, onPress: onClose }]}
    >
      {history.map((entry) => (
        <SecretRow
          key={entry.changedAt}
          label={t.item.replaced(new Date(entry.changedAt).toLocaleDateString(locale))}
          value={entry.password}
          onCopy={() => onCopy(entry.password)}
        />
      ))}
    </Dialog>
  );
}

const styles = StyleSheet.create({ large: { fontVariant: ['tabular-nums'] } });
