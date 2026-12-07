import { useNavigation } from 'expo-router';
import { DrawerActions } from 'expo-router/react-navigation';
import { FolderView } from '../../features/folder-view';
import { texts } from '../../features/texts';

/** What others share with the account. */
export default function SharedWithMe() {
  const navigation = useNavigation();
  return (
    <FolderView
      folderId={null}
      only="shared"
      title={texts.shared}
      writable={false}
      onMenu={() => navigation.dispatch(DrawerActions.openDrawer())}
    />
  );
}
