import { setStringAsync } from 'expo-clipboard';

/** Puts a value on the clipboard. The caller says it copied: a value is never logged. */
export async function copyText(value: string): Promise<void> {
  await setStringAsync(value);
}
