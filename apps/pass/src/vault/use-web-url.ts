import { getAppUrl } from '@ismou-workspace/mobile-account';
import { useAccount } from '@ismou-workspace/mobile-platform';
import { useEffect, useState } from 'react';

/** Pass on the web: its address as the account's server knows it, else the server's own. */
export function useWebUrl(): string {
  const account = useAccount();
  const [url, setUrl] = useState(account.server);
  useEffect(() => {
    void getAppUrl('pass')
      .then((found) => setUrl(found ?? account.server))
      .catch(() => undefined);
  }, [account.server]);
  return url;
}
