/**
 * Every text of Contacts's Android app, in English (the source). Shared texts (`common`, the
 * design system's) come from `@ismou-workspace/translations`.
 */
export const en = {
  contacts: {
    title: 'Contacts',
    welcome: 'Keep your contacts with you',
    signInHint:
      'Sign in with your Ismou account. Your contacts then appear in the phone’s contacts, and the changes you make there go back to Ismou.',
    signIn: 'Sign in',
    signInAgain: 'Sign in again',
    account: (name: string) => `Signed in as ${name}`,
    syncTitle: 'Sync with Ismou',
    syncDescription: 'Your Ismou contacts are kept in the phone’s contacts, both ways.',
    syncNow: 'Sync now',
    syncing: 'Syncing…',
    neverSynced: 'Not synced yet',
    lastSync: (when: string) => `Last sync: ${when}`,
    count: (count: number) => (count === 1 ? '1 contact' : `${count} contacts`),
    failed: (reason: string) => `The last sync failed: ${reason}`,
    permissionDenied: 'Allow Contacts to read and change the phone’s contacts to sync them.',
    actionFailed: 'Ismou could not do that. Try again.',
  },
};
