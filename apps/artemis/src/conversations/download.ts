import { exportUrl } from '@ismou-workspace/artemis-contracts/client';
import type { NativeTransport } from '@ismou-workspace/mobile-platform';
import { Directory, File, Paths } from 'expo-file-system';

/** A file's name from a conversation's title. */
export const exportName = (title: string) =>
  `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'conversation'}.md`;

/**
 * Downloads a conversation, then saves it where the person chooses; `false` when they back out of
 * choosing.
 */
export async function downloadConversation(
  transport: NativeTransport,
  conversationId: string,
  title: string,
): Promise<boolean> {
  const folder = new Directory(Paths.cache, 'exports', String(Date.now()));
  folder.create({ intermediates: true });
  const name = exportName(title);
  const downloaded = await File.downloadFileAsync(
    exportUrl(conversationId),
    new File(folder, name),
    { headers: await transport.authorization(), idempotent: true },
  );
  let target: Directory;
  try {
    target = await Directory.pickDirectoryAsync();
  } catch {
    return false;
  }
  target.createFile(name, 'text/markdown').write(await downloaded.bytes());
  return true;
}
