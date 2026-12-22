import {
  AppIcon,
  Button,
  notify,
  SignInWithIsmouButton,
  StatusScreen,
} from '@ismou-workspace/mobile-ui';
import { detectLocale } from '@ismou-workspace/translations';
import { LocaleProvider, useLocale } from '@ismou-workspace/translations/react';
import type { AppBrand } from '@ismou-workspace/ui/brand';
import { useState } from 'react';
import { en, fr } from './gate-messages';
import type { PlatformGate } from './platform-gate';

/** The phone's language: the account's isn't known until the app is open. */
const deviceLocale = detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]);

export interface IsmouGateProps {
  gate: PlatformGate;
  /** The app: its mark and its name, as the gate says it. */
  app: { brand: AppBrand; name: string };
}

/**
 * What an app shows until the Ismou account lets it in (`renderGate`): its own icon, what
 * happened, and the one thing to do about it, which is always in the Ismou app. The same in
 * every app, so signing in feels the same everywhere.
 */
export function IsmouGate({ gate, app }: IsmouGateProps) {
  return (
    <LocaleProvider locale={deviceLocale}>
      <Step gate={gate} app={app} />
    </LocaleProvider>
  );
}

function Step({ gate, app }: IsmouGateProps) {
  const locale = useLocale();
  const t = locale.startsWith('fr') ? fr : en;
  const [busy, setBusy] = useState(false);
  const mark = <AppIcon brand={app.brand} size={96} label={app.name} />;

  /** Opens the Ismou app; a failure is said, and the button is free again. */
  const open = (action: () => Promise<void>) => async () => {
    setBusy(true);
    try {
      await action();
    } catch {
      notify(t.openFailed);
    } finally {
      setBusy(false);
    }
  };

  switch (gate.status) {
    case 'loading':
      return <StatusScreen mark={mark} loading />;
    case 'signed-out':
      return (
        <StatusScreen
          mark={mark}
          title={t.signedOutTitle(app.name)}
          description={t.signedOutDescription(app.name)}
        >
          <SignInWithIsmouButton label={t.signIn} onPress={open(gate.openIsmou)} busy={busy} />
        </StatusScreen>
      );
    case 'sign-in-required':
      return (
        <StatusScreen
          mark={mark}
          title={t.signInRequiredTitle}
          description={t.signInRequiredDescription(gate.account.displayName)}
        >
          <SignInWithIsmouButton label={t.signInAgain} onPress={open(gate.openIsmou)} busy={busy} />
        </StatusScreen>
      );
    case 'consent-required':
      return (
        <StatusScreen
          mark={mark}
          title={t.consentTitle}
          description={t.consentDescription(app.name)}
        >
          <SignInWithIsmouButton label={t.retry} onPress={open(gate.openIsmou)} busy={busy} />
        </StatusScreen>
      );
    case 'no-app':
      return (
        <StatusScreen
          mark={mark}
          title={t.noAppTitle(app.name)}
          description={t.noAppDescription(app.name, gate.account.server)}
        />
      );
    case 'unreachable':
      return (
        <StatusScreen
          mark={mark}
          title={t.unreachableTitle}
          description={[t.unreachableDescription, gate.reason].filter(Boolean).join('\n\n')}
        >
          <Button label={t.retry} onPress={gate.retry} />
        </StatusScreen>
      );
    case 'ismou-missing':
      return (
        <StatusScreen
          mark={mark}
          title={t.missingTitle}
          description={t.missingDescription(app.name)}
        />
      );
  }
}
