/**
 * Every text of Contacts's Android app, in English (the source). Shared texts (`common`, the
 * design system's) come from `@ismou-workspace/translations`.
 */
export const en = {
  contacts: {
    title: 'Contacts',
    apps: 'Ismou apps',
    sync: 'Sync contacts to this phone',
    syncDetail: 'See who’s calling, and find everyone in your phone’s apps',
    bothWays: 'Changes go both ways, every 15 minutes.',
    lastSync: 'Last sync',
    lastSyncDetail: (when: string, count: number) =>
      `${when}, ${count === 1 ? '1 contact' : `${count} contacts`}`,
    never: 'Not synced yet',
    syncing: 'Syncing…',
    syncNow: 'Sync now',
    done: (count: number) =>
      count === 1 ? '1 contact, all up to date' : `${count} contacts, all up to date`,
    openPhone: 'Open your phone’s contacts',
    openWeb: 'Open Contacts on the web',
    blocked: {
      title: 'Android is blocking access to contacts',
      text: 'Allow it in your phone’s settings.',
      action: 'Open settings',
    },
    failed: {
      title: 'The last sync failed',
      text: (minutes: number) =>
        `Your Ismou server didn’t respond. Next attempt in ${minutes === 1 ? '1 minute' : `${minutes} minutes`}.`,
      action: 'Try again',
    },
    autoSync: {
      title: 'Automatic sync is off on this phone',
      text: 'Turn it on in Android’s account settings.',
      action: 'Open settings',
    },
    offline: 'You’re offline. Contacts will sync when you’re back.',
    removeTitle: 'Remove these contacts from your phone?',
    removeText: 'They stay in Ismou.',
    remove: 'Remove',
    actionFailed: 'Ismou could not do that. Try again.',
  },
  error: {
    title: 'Something went wrong',
    description: 'Contacts ran into a problem. Try again.',
    retry: 'Try again',
  },
};
