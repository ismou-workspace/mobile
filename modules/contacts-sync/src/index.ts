import { type NativeModule, requireNativeModule } from 'expo';

/*
 * The contacts sync is an Android sync adapter (`android/`), which Android runs for the device
 * account. The app turns it on and follows it with `@ismou-workspace/mobile-native-core`, under
 * the authority `com.android.contacts`; what is only Contacts' is here.
 */

declare class IsmouContactsModule extends NativeModule {
  report(): Promise<void>;
  turnOff(): Promise<void>;
  openPhoneContacts(): Promise<void>;
  openSyncSettings(): Promise<void>;
}

const native = requireNativeModule<IsmouContactsModule>('IsmouContacts');

/** Tells Contacts how this phone's sync stands: to call once it is turned on or refused. */
export const reportSync = () => native.report();

/** Stops the sync and takes its contacts off the phone; a change not sent yet stays. */
export const turnOffSync = () => native.turnOff();

/** Opens the phone's contacts app. */
export const openPhoneContacts = () => native.openPhoneContacts();

/** Opens Android's account sync settings, where automatic sync is turned on. */
export const openSyncSettings = () => native.openSyncSettings();
