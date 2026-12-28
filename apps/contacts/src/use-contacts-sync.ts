import { reportSync, turnOffSync } from '@ismou-workspace/mobile-contacts-sync';
import {
  enableSync,
  getSyncStatus,
  SYNC_AUTHORITIES,
  type SyncStatus,
  syncNow,
} from '@ismou-workspace/mobile-native-core';
import { confirm, useToast } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, PermissionsAndroid } from 'react-native';
import { useMessages } from './translations';

/** Android's contacts: the authority its sync adapter answers for. */
const AUTHORITY = SYNC_AUTHORITIES.contacts;

/** What the sync reads and writes in the phone's contacts. */
const CONTACT_PERMISSIONS = [
  PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
  PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS,
];

async function hasContactPermissions(): Promise<boolean> {
  const held = await Promise.all(CONTACT_PERMISSIONS.map((p) => PermissionsAndroid.check(p)));
  return held.every(Boolean);
}

/**
 * Asks for the contacts permissions, and with them for the notifications that say a change was
 * undone; true when the contacts ones are granted.
 */
async function askPermissions(): Promise<boolean> {
  const granted = await PermissionsAndroid.requestMultiple([
    ...CONTACT_PERMISSIONS,
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  ]);
  return CONTACT_PERMISSIONS.every((p) => granted[p] === PermissionsAndroid.RESULTS.GRANTED);
}

/** The phone's contacts sync, followed while the screen shows, and what the person does with it. */
export function useContactsSync() {
  const t = useMessages();
  const shared = useSharedMessages();
  const toast = useToast();
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [refused, setRefused] = useState(false);
  const [busy, setBusy] = useState(false);
  /** The last sync before the one asked for, until that one ends. */
  const [asked, setAsked] = useState<{ after: number | null }>();
  const messages = useRef(t);
  messages.current = t;

  const refresh = useCallback(async () => {
    try {
      setStatus(await getSyncStatus(AUTHORITY));
      setAllowed(await hasContactPermissions());
    } catch {
      toast({ message: messages.current.contacts.actionFailed });
    }
  }, [toast]);

  useEffect(() => {
    void refresh();
    // Back from the settings or from the Ismou app: what was changed there shows.
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  // Follows a sync while it runs.
  const following = status?.syncing || asked !== undefined;
  useEffect(() => {
    if (!following) return;
    const timer = setInterval(() => void refresh(), 2000);
    return () => clearInterval(timer);
  }, [following, refresh]);

  useEffect(() => {
    if (!asked || !status || status.syncing) return;
    if (status.lastError !== null) return setAsked(undefined);
    if (status.lastSyncAt === asked.after) return;
    setAsked(undefined);
    toast({ message: messages.current.contacts.done(status.count ?? 0) });
  }, [asked, status, toast]);

  /** Runs an action, one at a time; a failure is said. */
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch {
      toast({ message: t.contacts.actionFailed });
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  /** Asks for the permissions, then syncs; a refusal is shown, and told to Contacts. */
  const start = () =>
    run(async () => {
      const granted = await askPermissions();
      setAllowed(granted);
      setRefused(!granted);
      if (granted) {
        setAsked({ after: status?.lastSyncAt ?? null });
        await enableSync(AUTHORITY);
        await syncNow(AUTHORITY);
      }
      await reportSync();
    });

  const toggle = (on: boolean) => {
    if (on) {
      void start();
      return;
    }
    confirm({
      title: t.contacts.removeTitle,
      text: t.contacts.removeText,
      confirmLabel: t.contacts.remove,
      cancelLabel: shared.common.cancel,
      danger: true,
      onConfirm: () => void run(turnOffSync),
    });
  };

  const now = () => {
    if (!status?.enabled || !allowed) return;
    void run(async () => {
      setAsked({ after: status.lastSyncAt });
      await syncNow(AUTHORITY);
    });
  };

  return { status, allowed, refused, busy, toggle, syncNow: now };
}
