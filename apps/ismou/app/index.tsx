import { useIsmouAccount } from '@ismou-workspace/mobile-account';
import { useReturnTo, useScopeAsked } from '@ismou-workspace/mobile-authenticator';
import { AppIcon, StatusScreen } from '@ismou-workspace/mobile-ui';
import { AccountScreen } from '../src/account-screen';
import { SignInScreen } from '../src/sign-in-screen';
import { useMessages } from '../src/translations';

/** The only screen: signing in when there is no account, the account and the way out when there is. */
export default function Home() {
  const t = useMessages();
  const account = useIsmouAccount();
  const returnTo = useReturnTo();
  const scope = useScopeAsked();

  if (account === undefined) {
    return <StatusScreen mark={<AppIcon brand="core" size={96} label={t.ismou.name} />} loading />;
  }
  return account === null ? (
    <SignInScreen returnTo={returnTo} scope={scope} />
  ) : (
    <AccountScreen account={account} returnTo={returnTo} scope={scope} />
  );
}
