import { useAppSession } from '@ismou-workspace/app-client';
import { AccountAvatar as Avatar } from '@ismou-workspace/mobile-ui';

/** The signed-in account's picture. */
export function AccountAvatar({ size = 40 }: { size?: number }) {
  const { account, coreUrl } = useAppSession();
  return <Avatar coreUrl={coreUrl} accountId={account.id} size={size} />;
}
