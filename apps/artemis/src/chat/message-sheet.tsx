import type { ArtemisUIMessage } from '@ismou-workspace/artemis-contracts';
import { textOf } from '@ismou-workspace/artemis-contracts/client';
import { ActionSheet, ActionSheetOption, notify } from '@ismou-workspace/mobile-ui';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowClockwiseIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CopyIcon,
  PencilSimpleIcon,
} from 'phosphor-react-native';
import { useMessages } from '@/translations';
import { versionsOf } from './message-versions';

/**
 * A message's options, opened by a long press: copy it; edit the person's (in the composer), or
 * write the answer again; go to its previous or next version. Nothing changes while an answer is
 * being written.
 */
export function MessageSheet({
  message,
  visible,
  busy,
  onClose,
  onEdit,
  onRetry,
  onSelectVersion,
}: {
  message: ArtemisUIMessage;
  visible: boolean;
  /** An answer is being written: nothing may change. */
  busy: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRetry: () => void;
  onSelectVersion: (messageId: string) => void;
}) {
  const t = useMessages();
  const text = textOf(message.parts);
  const { previous, next } = versionsOf(message);
  const person = message.role === 'user';
  const then = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <ActionSheet visible={visible} onClose={onClose}>
      {text ? (
        <ActionSheetOption
          label={t.chat.copy}
          icon={CopyIcon}
          onPress={then(() => {
            void Clipboard.setStringAsync(text).then(() => notify(t.chat.copied));
          })}
        />
      ) : null}
      {busy ? null : person ? (
        <ActionSheetOption label={t.chat.edit} icon={PencilSimpleIcon} onPress={then(onEdit)} />
      ) : (
        <ActionSheetOption label={t.chat.retry} icon={ArrowClockwiseIcon} onPress={then(onRetry)} />
      )}
      {!busy && previous ? (
        <ActionSheetOption
          label={t.thread.previousVersion}
          icon={CaretLeftIcon}
          onPress={then(() => onSelectVersion(previous))}
        />
      ) : null}
      {!busy && next ? (
        <ActionSheetOption
          label={t.thread.nextVersion}
          icon={CaretRightIcon}
          onPress={then(() => onSelectVersion(next))}
        />
      ) : null}
    </ActionSheet>
  );
}
