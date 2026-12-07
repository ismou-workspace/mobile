import { useLocalSearchParams, useRouter } from 'expo-router';
import { FolderView } from '../../features/folder-view';

/** A folder below the top of the drive. */
export default function Folder() {
  const router = useRouter();
  const { id, name, writable } = useLocalSearchParams<{
    id: string;
    name?: string;
    writable?: string;
  }>();
  return (
    <FolderView
      folderId={id}
      title={name ?? ''}
      writable={writable === '1'}
      onBack={() => router.back()}
    />
  );
}
