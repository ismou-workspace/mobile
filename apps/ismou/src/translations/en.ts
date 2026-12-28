/**
 * Every text of the Ismou Android app, in English (the source). Shared texts (`common`, the
 * design system's) come from `@ismou-workspace/translations`.
 */
export const en = {
  ismou: {
    name: 'Ismou',
    /** The apps that may send people here, by package, as the sign-in names them. */
    apps: {
      'net.ismou.artemis': 'Artemis',
      'net.ismou.contacts': 'Contacts',
      'net.ismou.pass': 'Pass',
    } as Record<string, string>,
  },
  signIn: {
    title: 'Connect to your server',
    description: 'Sign in once for all the Ismou apps on this phone.',
    addressLabel: 'Server address',
    addressPlaceholder: 'ismou.example.org',
    action: 'Continue',
    busy: 'One moment…',
    errors: {
      empty: 'Enter your server address',
      invalid: 'Enter a valid server address',
      none: 'There’s no Ismou server at this address',
      silent: 'This server didn’t respond. Check your connection and try again.',
      insecure: 'This address isn’t secure (https). Your password could be read on the way.',
      closed: 'You’re not signed in',
      failed: (reason: string) => `Couldn’t sign in: ${reason}`,
    },
    anyway: 'Continue anyway',
    again: 'Try again',
  },
  account: {
    apps: 'Apps on this phone',
    open: 'Open',
    absent: 'Not installed',
    get: 'Get',
    group: 'Account',
    settings: 'Settings',
    onTheWeb: 'On the web',
    signOut: 'Sign out',
    signOutTitle: 'Sign out of Ismou?',
    signOutText:
      'You’ll be signed out of every Ismou app on this phone, and your contacts will stop syncing.',
    signOutFailed: 'Couldn’t sign out',
    openFailed: 'The app couldn’t be opened',
    ended: {
      title: 'Your session has ended',
      text: 'Sign in again to keep using your apps.',
      action: 'Sign in',
    },
    offline: {
      title: 'No connection',
      text: 'We can’t check your account right now. Your apps still work with what’s saved on this phone.',
      action: 'Try again',
    },
    asked: {
      title: (app: string) => `${app} is asking for permission`,
      text: (app: string) => `You’ll return to ${app}.`,
      action: 'Continue',
    },
  },
  notifications: {
    group: 'Notifications',
    title: 'Notifications',
    detail: 'For new emails, events and shared items',
    delay:
      'Checked every 15 minutes. When your phone sleeps, Android can delay them by an hour or more.',
    live: 'Right away',
    liveDetail: 'Keeps a connection open. Uses more battery and shows a permanent notification.',
    lastCheck: (when: string) => `Last check: ${when}`,
    never: 'Not checked yet',
    checkNow: 'Check now',
    what: 'What you’re notified about',
    blocked: {
      title: 'Android is blocking notifications',
      text: 'Allow them in your phone’s settings.',
      action: 'Open settings',
    },
    limited: {
      title: 'Android may still delay them',
      text: 'Let Ismou run without battery limits.',
      action: 'Allow',
    },
    failed: 'Your server didn’t respond at the last check.',
  },
  error: {
    title: 'Something went wrong',
    description: 'Ismou ran into a problem. Try again.',
    retry: 'Try again',
  },
};
