import {
  type ConversationFile,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
} from '@ismou-workspace/artemis-contracts';
import { getDocumentAsync } from 'expo-document-picker';
import { useCallback, useRef, useState } from 'react';
import { uploadFile } from '../../api/artemis';

/** A file attached to the message being written: on its way, ready, or refused. */
export type PendingAttachment = {
  key: string;
  name: string;
  contentType: string;
  status: 'uploading' | 'ready' | 'tooLarge' | 'failed';
  /** Once uploaded. */
  file?: ConversationFile;
  /** Why the upload failed, as Artemis said. */
  error?: string;
};

/**
 * The files attached to the message being written, each uploaded as soon as it is picked. The
 * message goes once they are all ready; a refused one stays, marked, until removed. A file
 * uploaded then removed is left to Artemis, which drops attachments never sent.
 */
export function useAttachments() {
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const counter = useRef(0);

  const update = useCallback(
    (key: string, change: Partial<PendingAttachment>) =>
      setAttachments((current) =>
        current.map((attachment) =>
          attachment.key === key ? { ...attachment, ...change } : attachment,
        ),
      ),
    [],
  );

  /** Picks files on the phone, and uploads them. */
  const pick = async () => {
    const picked = await getDocumentAsync({ multiple: true, copyToCacheDirectory: true });
    if (picked.canceled) return;
    const files = picked.assets.slice(0, Math.max(0, MAX_ATTACHMENTS - attachments.length));
    const added = files.map((file): PendingAttachment => {
      counter.current += 1;
      return {
        key: `${counter.current}`,
        name: file.name,
        contentType: file.mimeType ?? 'application/octet-stream',
        status: (file.size ?? 0) > MAX_ATTACHMENT_BYTES ? 'tooLarge' : 'uploading',
      };
    });
    setAttachments((current) => [...current, ...added]);
    added.forEach((attachment, index) => {
      const file = files[index];
      if (attachment.status !== 'uploading' || !file) return;
      uploadFile({ uri: file.uri, name: file.name, type: attachment.contentType }).then(
        (uploaded) => update(attachment.key, { status: 'ready', file: uploaded }),
        (error: unknown) =>
          update(attachment.key, {
            status: 'failed',
            error: error instanceof Error ? error.message : undefined,
          }),
      );
    });
  };

  return {
    attachments,
    pick,
    remove: (key: string) =>
      setAttachments((current) => current.filter((attachment) => attachment.key !== key)),
    clear: () => setAttachments([]),
    /** Every file is uploaded: the message may go. */
    ready: attachments.every((attachment) => attachment.status === 'ready'),
    /** No more files may be attached. */
    full: attachments.length >= MAX_ATTACHMENTS,
    fileIds: attachments.flatMap((attachment) => (attachment.file ? [attachment.file.id] : [])),
  };
}

export type Attachments = ReturnType<typeof useAttachments>;
