import { EFFORTS, type Effort, MAX_ATTACHMENT_BYTES } from '@ismou-workspace/artemis-contracts';
import {
  AttachmentChip,
  Button,
  ChatComposer,
  type ChatComposerDictation,
  ChoiceSheet,
  Gauge,
  IconButton,
  Inline,
  locale,
  messages,
  Plus,
  Stack,
  showToast,
  Text,
} from '@ismou-workspace/mobile-ui';
import { useMemo, useState } from 'react';
import { transcribe } from '../../api/artemis';
import { useCapabilities } from '../../api/queries';
import { texts } from '../../texts';
import type { Attachments, PendingAttachment } from './use-attachments';

const t = texts.chat;
const BYTES_PER_MEGABYTE = 1024 * 1024;

/** What the composer sends. */
export type ComposedMessage = { text: string; fileIds: string[] };

/** Why a file can't go, if one can't. */
function refusalOf(attachments: readonly PendingAttachment[]): string | undefined {
  const refused = attachments.find(
    (attachment) => attachment.status === 'tooLarge' || attachment.status === 'failed',
  );
  if (!refused) return undefined;
  return refused.status === 'tooLarge'
    ? t.attachmentTooLarge(refused.name, MAX_ATTACHMENT_BYTES / BYTES_PER_MEGABYTE)
    : t.attachmentFailed(refused.name, refused.error ?? t.unknownError);
}

export const effortChoices = EFFORTS.map((value) => ({
  value,
  label: t.efforts.names[value],
  description: t.efforts.hints[value],
}));

export type MessageComposerProps = {
  attachments: Attachments;
  /** How much Claude thinks before it answers. */
  effort: Effort;
  onEffortChange: (effort: Effort) => void;
  /** An answer is being written: sending waits, stopping is offered. */
  running: boolean;
  onSend: (message: ComposedMessage) => void;
  onStop: () => void;
  /** Sending is impossible (Claude is not set up), or under way. */
  disabled?: boolean;
  autoFocus?: boolean;
};

/**
 * Where the person writes, or dictates (when a speech-to-text service is set up): the text, the
 * files attached, the effort of the answer.
 */
export function MessageComposer({
  attachments,
  effort,
  onEffortChange,
  running,
  onSend,
  onStop,
  disabled = false,
  autoFocus = false,
}: MessageComposerProps) {
  const [text, setText] = useState('');
  const [choosingEffort, setChoosingEffort] = useState(false);
  const refusal = refusalOf(attachments.attachments);
  const canDictate = useCapabilities().data?.dictation ?? false;
  const dictation = useMemo<ChatComposerDictation | undefined>(
    () =>
      canDictate
        ? {
            transcribe: (uri) =>
              transcribe({ uri, name: 'dictation.m4a', type: 'audio/mp4' }, locale),
            // The microphone refused says so; anything else, that the dictation failed.
            onError: (error) =>
              showToast(
                error instanceof Error && error.message === messages.chat.microphoneRefused
                  ? error.message
                  : t.dictationFailed,
                'danger',
              ),
          }
        : undefined,
    [canDictate],
  );

  const submit = (written: string) => {
    const something = written.trim() !== '' || attachments.attachments.length > 0;
    if (!something || !attachments.ready || running || disabled) return;
    onSend({ text: written.trim(), fileIds: attachments.fileIds });
    setText('');
    attachments.clear();
  };

  const something = text.trim() !== '' || attachments.attachments.length > 0;
  return (
    <>
      <ChatComposer
        value={text}
        onValueChange={setText}
        onSubmit={submit}
        running={running}
        onStop={onStop}
        canSubmit={something && attachments.ready && !disabled}
        dictation={dictation}
        placeholder={t.placeholder}
        autoFocus={autoFocus}
        disabled={disabled && !running}
        attachments={
          attachments.attachments.length > 0 ? (
            <Stack gap="xs">
              <Inline gap="xs">
                {attachments.attachments.map((attachment) => (
                  <AttachmentChip
                    key={attachment.key}
                    name={attachment.name}
                    contentType={attachment.contentType}
                    busy={attachment.status === 'uploading'}
                    failed={attachment.status === 'tooLarge' || attachment.status === 'failed'}
                    onRemove={() => attachments.remove(attachment.key)}
                  />
                ))}
              </Inline>
              {refusal ? (
                <Text variant="caption" tone="muted">
                  {refusal}
                </Text>
              ) : null}
            </Stack>
          ) : undefined
        }
        tools={
          <Inline gap="xs">
            <IconButton
              icon={Plus}
              label={t.attach}
              size="sm"
              disabled={attachments.full || disabled}
              onPress={() => void attachments.pick()}
            />
            <Button
              label={t.efforts.names[effort]}
              icon={Gauge}
              variant="ghost"
              size="sm"
              accessibilityLabel={`${t.efforts.label}: ${t.efforts.names[effort]}`}
              onPress={() => setChoosingEffort(true)}
            />
          </Inline>
        }
      />
      <ChoiceSheet
        open={choosingEffort}
        onClose={() => setChoosingEffort(false)}
        title={t.efforts.label}
        choices={effortChoices}
        value={effort}
        onChange={onEffortChange}
      />
    </>
  );
}
