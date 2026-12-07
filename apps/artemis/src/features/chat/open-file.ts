import { showToast } from '@ismou-workspace/mobile-ui';
import { Directory, File, Paths } from 'expo-file-system';
import { getContentUriAsync } from 'expo-file-system/legacy';
import { startActivityAsync } from 'expo-intent-launcher';
import { useCallback } from 'react';
import { fileContentPath } from '../../api/artemis';
import { getArtemisAccess } from '../../api/client';
import { texts } from '../../texts';

/** Android's flag letting the app that opens a file read it. */
const GRANT_READ_URI_PERMISSION = 1;

/** A file of Artemis: attached to a message, made by the assistant, kept in a project. */
export type ArtemisFile = { id: string; name: string; contentType: string };

/** Downloads a file of Artemis (`path`, its content's address) into the cache, then opens it. */
export async function openArtemisFile(file: ArtemisFile, path = fileContentPath(file.id)) {
  const { url, token } = await getArtemisAccess();
  const folder = new Directory(Paths.cache, 'artemis', file.id);
  folder.create({ idempotent: true, intermediates: true });
  const local = await File.downloadFileAsync(`${url}${path}`, new File(folder, file.name), {
    headers: { Authorization: `Bearer ${token}` },
    idempotent: true,
  });
  // Another app reads it through a content address, as Android wants.
  await startActivityAsync('android.intent.action.VIEW', {
    data: await getContentUriAsync(local.uri),
    type: file.contentType || 'application/octet-stream',
    flags: GRANT_READ_URI_PERMISSION,
  });
}

/** Opens a file of Artemis in the phone's app for its kind; a toast when it can't. */
export function useOpenFile() {
  return useCallback((file: ArtemisFile, path?: string) => {
    openArtemisFile(file, path).catch(() => showToast(texts.phone.downloadFailed, 'danger'));
  }, []);
}
