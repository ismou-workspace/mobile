import { type NativeModule, requireNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

export type NotificationsStatus = {
  /** Android's permission: `ask` before it was asked. */
  permission: 'granted' | 'denied' | 'ask';
  enabled: boolean;
  live: boolean;
  /** Left out of battery optimisation. */
  unrestricted: boolean;
  lastCheckAt: number | null;
  lastError: 'unreachable' | 'sign-in-required' | null;
};

declare class IsmouNotificationsModule extends NativeModule {
  getStatus(): Promise<NotificationsStatus>;
  setAsked(): Promise<void>;
  setEnabled(on: boolean): Promise<void>;
  setLive(on: boolean): Promise<void>;
  checkNow(): Promise<void>;
  openSystemSettings(): Promise<void>;
  askUnrestricted(): Promise<void>;
}

const native = requireNativeModule<IsmouNotificationsModule>('IsmouNotifications');

/** The first Android whose apps ask before notifying. */
const ASKS_FROM = 33;

export const getStatus = () => native.getStatus();

/** Switching on asks Android's permission first; switching off withdraws what is shown. */
export async function setEnabled(on: boolean): Promise<void> {
  if (on && Number(Platform.Version) >= ASKS_FROM) {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    await native.setAsked();
  }
  await native.setEnabled(on);
}

/** Right away: a connection kept open. It also asks to be left out of battery optimisation. */
export async function setLive(on: boolean): Promise<void> {
  await native.setLive(on);
  if (on && !(await native.getStatus()).unrestricted) await native.askUnrestricted();
}

export const checkNow = () => native.checkNow();
export const openSystemSettings = () => native.openSystemSettings();
/** Asks Android to let the app run without battery limits. */
export const askUnrestricted = () => native.askUnrestricted();
