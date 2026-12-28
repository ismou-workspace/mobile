import { AppIcon } from '@ismou-workspace/mobile-ui';
import { useMessages } from '../translations';

export function PassMark() {
  const t = useMessages();
  return <AppIcon app="pass" size={88} label={t.app.name} />;
}
