import { type NativeModule, requireNativeModule } from 'expo';

/** A file or a folder of the drive (`drive.item`), as the device names it. */
export type DriveItem = {
  /** Names it to the native module and to Android's storage alike. */
  id: string;
  name: string;
  kind: 'folder' | 'file';
  contentType: string | null;
  /** Bytes, files only. */
  size: number | null;
  /** Milliseconds. */
  updatedAt: number | null;
  hasThumbnail: boolean;
  /** The account may rename it, trash it, and add to it (a folder). */
  canWrite: boolean;
  /** Reached through a share. */
  shared: boolean;
};

declare class IsmouDriveModule extends NativeModule {
  list(folderId: string | null): Promise<DriveItem[]>;
  search(query: string): Promise<DriveItem[]>;
  createFolder(parentId: string | null, name: string): Promise<DriveItem>;
  upload(
    parentId: string | null,
    uri: string,
    name: string | null,
    mimeType: string | null,
  ): Promise<DriveItem>;
  rename(id: string, name: string): Promise<DriveItem>;
  trash(id: string): Promise<void>;
  open(id: string): Promise<void>;
  share(id: string): Promise<void>;
  refreshRoots(): Promise<void>;
}

const native = requireNativeModule<IsmouDriveModule>('IsmouDrive');

/** A folder's items, or (`null`) the top of the drive and what is shared with the account. */
export const listItems = (folderId: string | null) => native.list(folderId);

export const searchItems = (query: string) => native.search(query);

export const createFolder = (parentId: string | null, name: string) =>
  native.createFolder(parentId, name);

/** Uploads a file the person picked (a `content://` or `file://` address). */
export const uploadFile = (
  parentId: string | null,
  file: { uri: string; name?: string | null; mimeType?: string | null },
) => native.upload(parentId, file.uri, file.name ?? null, file.mimeType ?? null);

export const renameItem = (id: string, name: string) => native.rename(id, name);

/** Moves it to the trash, with everything below it. */
export const trashItem = (id: string) => native.trash(id);

/** Shows the file in an app the person picks. Rejects with `NO_APP` when none opens it. */
export const openItem = (id: string) => native.open(id);

export const shareItem = (id: string) => native.share(id);

/** Tells Android's storage the account changed. */
export const refreshStorageRoots = () => native.refreshRoots();
