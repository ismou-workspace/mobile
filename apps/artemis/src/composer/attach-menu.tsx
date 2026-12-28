import type { PickedFile } from '@ismou-workspace/artemis-contracts/client';
import { useAttachableTypes } from '@ismou-workspace/artemis-contracts/client';
import { GroupTitle, Row, Sheet, useToast } from '@ismou-workspace/mobile-ui';
import { CameraIcon, FileIcon } from 'phosphor-react-native';
import { AppMark } from '@/answers/app-mark';
import { useMessages } from '@/translations';
import { type AttachableType, byShape } from './attachable';
import { askSettings } from './permission';
import { pickDocuments, takePhoto } from './picked-files';

/** Take a photo, pick files, or add things from the apps. */
export function AttachMenu({
  visible,
  onClose,
  onFiles,
  onType,
}: {
  visible: boolean;
  onClose: () => void;
  onFiles: (files: PickedFile[]) => void;
  onType: (type: AttachableType) => void;
}) {
  const t = useMessages().composer;
  const toast = useToast();
  const { shaped, others } = byShape(useAttachableTypes().data ?? []);

  const pick = async (picker: () => Promise<PickedFile[] | 'blocked'>) => {
    onClose();
    try {
      const picked = await picker();
      if (picked === 'blocked') askSettings(t.cameraBlocked, t);
      else onFiles(picked);
    } catch (error) {
      toast({ message: error instanceof Error ? error.message : String(error) });
    }
  };
  const typeRow = (type: AttachableType) => (
    <Row
      key={type.id}
      media={<AppMark id={type.appId} name={type.appName} iconUrl={type.iconUrl} />}
      title={type.plural}
      detail={type.appName}
      onPress={() => {
        onClose();
        onType(type);
      }}
    />
  );

  return (
    <Sheet visible={visible} onClose={onClose} title={t.attach}>
      <Row
        media={<CameraIcon size={24} />}
        title={t.takePhoto}
        onPress={() => void pick(takePhoto)}
      />
      <Row
        media={<FileIcon size={24} />}
        title={t.photosFiles}
        detail={t.upTo}
        onPress={() => void pick(pickDocuments)}
      />
      {shaped.map(typeRow)}
      {others.length > 0 ? <GroupTitle>{t.otherApps}</GroupTitle> : null}
      {others.map(typeRow)}
    </Sheet>
  );
}
