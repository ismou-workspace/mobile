import { useNavigation } from 'expo-router';
import { DrawerActions } from 'expo-router/react-navigation';
import { FolderView } from '../../features/folder-view';
import { texts } from '../../features/texts';

/** The account's own drive: the top of it. */
export default function MyDrive() {
  const navigation = useNavigation();
  return (
    <FolderView
      folderId={null}
      only="mine"
      title={texts.myDrive}
      writable
      onMenu={() => navigation.dispatch(DrawerActions.openDrawer())}
    />
  );
}
