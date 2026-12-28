import type { NativeTransport } from '@ismou-workspace/mobile-platform';
import { Directory, File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/**
 * Opens a file Artemis keeps (at `url`, the app's): downloaded with the session's token into the
 * cache, then handed to the apps of the phone that open it.
 */
export async function openAppFile(
  transport: NativeTransport,
  file: { url: string; name: string; contentType: string },
): Promise<void> {
  const folder = new Directory(Paths.cache, 'files', String(Date.now()));
  folder.create({ intermediates: true });
  const downloaded = await File.downloadFileAsync(file.url, new File(folder, file.name), {
    headers: await transport.authorization(),
    idempotent: true,
  });
  await shareAsync(downloaded.uri, { mimeType: file.contentType, dialogTitle: file.name });
}
