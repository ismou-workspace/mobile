import { AppIcon, ItemMark } from '@ismou-workspace/mobile-ui';
import { APP_ICON_IDS, type AppIconId } from '@ismou-workspace/ui/brand';
import { AppPicture, usePictureUrl } from './image-answer';

const isAppIcon = (id: string): id is AppIconId => (APP_ICON_IDS as readonly string[]).includes(id);

/** An app's icon: the suite's drawing of it, else the one the app gives. */
export function AppMark({
  id,
  name,
  iconUrl,
  size = 32,
}: {
  id: string;
  name: string;
  iconUrl?: string | null | undefined;
  size?: number;
}) {
  const url = usePictureUrl(iconUrl);
  if (isAppIcon(id)) return <AppIcon app={id} size={size} />;
  if (!url) return <ItemMark title={name} size={size} />;
  return <AppPicture url={url} style={{ width: size, height: size }} fit="contain" />;
}
