/**
 * Every text of Contacts's Android app, in English (the source). Shared texts (`common`, the
 * design system's) come from `@ismou-workspace/translations`.
 */
export const en = {
  contacts: {
    title: 'Contacts',
    account: (name: string) => `Signed in as ${name}`,
    syncTitle: 'Sync with Ismou',
    syncDescription: 'Your Ismou contacts are kept in the phone’s contacts, both ways.',
    syncNow: 'Sync now',
    syncing: 'Syncing…',
    neverSynced: 'Not synced yet',
    lastSync: (when: string) => `Last sync: ${when}`,
    count: (count: number) => (count === 1 ? '1 contact' : `${count} contacts`),
    failedTitle: 'The last sync failed',
    failed: (reason: string) => reason,
    manageAccount: 'Open Ismou',
    permissionTitle: 'Contacts needs access to your phone’s contacts',
    permissionDenied: 'Allow Contacts to read and change the phone’s contacts to sync them.',
    openSettings: 'Open settings',
    actionFailed: 'Ismou could not do that. Try again.',
    loadFailed: 'The state of the sync can’t be read.',
  },
  error: {
    title: 'Something went wrong',
    description: 'Contacts ran into a problem. Try again.',
    retry: 'Try again',
  },
};
