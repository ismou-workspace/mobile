import { RELEASES_URL } from '@ismou-workspace/mobile-account';
import { AppIcon, type AppIconId, PageState, Skeleton } from '@ismou-workspace/mobile-ui';
import { detectLocale } from '@ismou-workspace/translations';
import { LocaleProvider, useLocale } from '@ismou-workspace/translations/react';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { en, fr } from './gate-messages';
import type { PlatformGate } from './platform-gate';

/** The phone's language: the account's isn't known until the app is open. */
const deviceLocale = detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]);

export interface IsmouGateProps {
  gate: PlatformGate;
  /** The app: its icon and its name, as the gate says it. */
  app: { id: AppIconId; name: string };
}

/**
 * What an app shows until the Ismou account lets it in (`renderGate`): its own icon, what
 * happened, and the one thing to do about it. The same in every app, so signing in feels the same
 * everywhere.
 */
export function IsmouGate(props: IsmouGateProps) {
  return (
    <LocaleProvider locale={deviceLocale}>
      <Step {...props} />
    </LocaleProvider>
  );
}

function Step({ gate, app }: IsmouGateProps) {
  const t = useLocale().startsWith('fr') ? fr : en;
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const mark = <AppIcon app={app.id} size={88} label={app.name} />;

  /** Opens the Ismou app; a failure is said, and the button is free again. */
  const open = (action: () => Promise<void>) => async () => {
    setBusy(true);
    setFailed(false);
    try {
      await action();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const said = (text: string) => (failed ? `${text}\n\n${t.openFailed}` : text);

  switch (gate.status) {
    case 'loading':
      return (
        <View style={{ flex: 1, paddingTop: insets.top + 56 }}>
          <Skeleton />
        </View>
      );
    case 'ismou-missing':
      return (
        <PageState
          mark={mark}
          title={t.missing.title}
          text={t.missing.text}
          action={{ label: t.missing.action, onPress: () => void Linking.openURL(RELEASES_URL) }}
        />
      );
    case 'signed-out':
      return (
        <PageState
          mark={mark}
          title={t.signedOut.title}
          text={said(t.signedOut.text)}
          action={{ label: t.signedOut.action, onPress: open(gate.openIsmou), busy }}
        />
      );
    case 'sign-in-required':
      return (
        <PageState
          mark={mark}
          title={t.signInRequired.title}
          text={said(t.signInRequired.text(app.name))}
          action={{ label: t.signInRequired.action, onPress: open(gate.openIsmou), busy }}
        />
      );
    case 'consent-required':
      return (
        <PageState
          mark={mark}
          title={t.consent.title(app.name)}
          text={said(t.rights[app.id] ?? '')}
          action={{ label: t.consent.action, onPress: open(gate.openIsmou), busy }}
        />
      );
    case 'no-app':
      return (
        <PageState
          mark={mark}
          title={t.noApp.title(app.name)}
          text={t.noApp.text}
          action={{ label: t.noApp.action, onPress: gate.retry }}
        />
      );
    case 'unreachable':
      return (
        <PageState
          mark={mark}
          title={t.unreachable.title}
          text={t.unreachable.text}
          action={{ label: t.unreachable.action, onPress: gate.retry }}
        />
      );
  }
}
