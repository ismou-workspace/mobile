import { MAX_MESSAGE_LENGTH, type PersonMessage } from '@ismou-workspace/artemis-contracts';
import {
  AttachmentChip,
  ChatBubble,
  ChatMessage,
  Check,
  Copy,
  Inline,
  MessageAction,
  MessageActions,
  PencilSimple,
  TextSheet,
  useCopy,
} from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { texts } from '../../texts';
import { MessageVersions } from './message-versions';
import { useOpenFile } from './open-file';

const t = texts.chat;

export type PersonMessageViewProps = {
  message: PersonMessage;
  /** Opened from the search: marked for a moment. */
  focused?: boolean;
  /** An answer is being written in the conversation: nothing may change meanwhile. */
  busy: boolean;
  /** The message written again: a new version, answered anew. */
  onEdit: (text: string) => Promise<unknown>;
  onSelectVersion: (messageId: string) => void;
};

/** What the person wrote, with their files, copied, written again or seen in its other versions. */
export function PersonMessageView({
  message,
  focused = false,
  busy,
  onEdit,
  onSelectVersion,
}: PersonMessageViewProps) {
  const { copied, copy } = useCopy();
  const openFile = useOpenFile();
  const [editing, setEditing] = useState(false);

  const footer = (
    <MessageActions>
      {message.text ? (
        <MessageAction
          icon={copied ? Check : Copy}
          label={copied ? t.copied : t.copy}
          onPress={() => copy(message.text)}
        />
      ) : null}
      <MessageAction
        icon={PencilSimple}
        label={t.edit}
        disabled={busy}
        onPress={() => setEditing(true)}
      />
      <MessageVersions message={message} disabled={busy} onSelect={onSelectVersion} />
    </MessageActions>
  );

  return (
    <>
      <ChatMessage author="person" footer={footer} highlighted={focused}>
        {message.files.length > 0 ? (
          <Inline gap="xs" wrap justify="flex-end">
            {message.files.map((file) => (
              <AttachmentChip
                key={file.id}
                name={file.name}
                contentType={file.contentType}
                onPress={() => openFile(file)}
              />
            ))}
          </Inline>
        ) : null}
        {message.text ? <ChatBubble>{message.text}</ChatBubble> : null}
      </ChatMessage>
      <TextSheet
        open={editing}
        title={t.edit}
        label={t.editMessage}
        initial={message.text}
        submit={t.send}
        multiline
        maxLength={MAX_MESSAGE_LENGTH}
        onSubmit={onEdit}
        onClose={() => setEditing(false)}
      />
    </>
  );
}
