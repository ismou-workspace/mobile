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
    title: 'Sign in to Ismou',
    description:
      'Enter the address of your Ismou. Once you are signed in, every Ismou app on this phone is too.',
    addressLabel: 'Address of your Ismou',
    addressPlaceholder: 'ismou.example.org',
    addressHint: 'The address you open in your browser.',
    action: 'Sign in',
    emptyAddress: 'Enter the address of your Ismou.',
    invalidAddress: 'This is not an address.',
    failed: (reason: string) => `Couldn’t sign in: ${reason}`,
    failedUnknown: 'Couldn’t sign in. Check the address and your connection, then try again.',
    returnTo: (app: string) => `You will go back to ${app} once signed in.`,
  },
  account: {
    signedIn: 'Signed in',
    address: 'Ismou',
    signOut: 'Sign out',
    signOutTitle: 'Sign out of Ismou?',
    signOutDescription:
      'Every Ismou app on this phone is signed out, and the contacts stop syncing.',
    signOutFailed: 'Couldn’t sign out',
    ended: {
      title: 'Your sign-in has ended',
      description: 'Sign in again to keep using your Ismou apps.',
      action: 'Sign in again',
    },
    asked: {
      title: (app: string) => `${app} asks you to sign in again`,
      description: 'This lets Ismou renew what the app is allowed to do.',
      action: 'Continue',
    },
    checking: 'Checking your sign-in',
    unreachable: 'Can’t check your sign-in right now. Check your connection.',
    apps: 'Ismou apps on this phone are signed in with this account.',
  },
  error: {
    title: 'Something went wrong',
    description: 'Ismou ran into a problem. Try again.',
    retry: 'Try again',
  },
};
