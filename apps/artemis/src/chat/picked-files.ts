import { MAX_ATTACHMENTS } from '@ismou-workspace/artemis-contracts';
import type { PickedFile } from '@ismou-workspace/artemis-contracts/client';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

const UNKNOWN_TYPE = 'application/octet-stream';

/** A file of the phone, as an upload sends it. */
function pickedFile(uri: string, name: string, contentType: string, size: number): PickedFile {
  return { name, contentType, size, body: { uri, name, type: contentType } };
}

/** Files the person picks among the phone's. None when they back out. */
export async function pickDocuments(): Promise<PickedFile[]> {
  const result = await DocumentPicker.getDocumentAsync({
    multiple: true,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return [];
  return result.assets.map((asset) =>
    pickedFile(asset.uri, asset.name, asset.mimeType ?? UNKNOWN_TYPE, asset.size ?? 0),
  );
}

function picturesOf(result: ImagePicker.ImagePickerResult): PickedFile[] {
  if (result.canceled) return [];
  return result.assets.map((asset, index) => {
    const contentType = asset.mimeType ?? 'image/jpeg';
    const name =
      asset.fileName ?? `photo-${Date.now()}-${index}.${contentType.split('/')[1] ?? 'jpg'}`;
    return pickedFile(asset.uri, name, contentType, asset.fileSize ?? 0);
  });
}

/** Pictures the person picks in the gallery. */
export async function pickPhotos(): Promise<PickedFile[]> {
  return picturesOf(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_ATTACHMENTS,
      quality: 0.9,
    }),
  );
}

/** A photo the person takes. None without the camera's permission. */
export async function takePhoto(): Promise<PickedFile[]> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return [];
  return picturesOf(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 }));
}
