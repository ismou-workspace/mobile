import AsyncStorage from '@react-native-async-storage/async-storage';

/* The text written and not sent, kept per conversation until the person signs out. */

const PREFIX = 'artemis:draft:';

export const draftKey = (conversationId: string | undefined) =>
  `${PREFIX}${conversationId ?? 'main'}`;

export const readDraft = async (key: string) => (await AsyncStorage.getItem(key)) ?? '';

export function keepDraft(key: string, text: string): void {
  void (text === '' ? AsyncStorage.removeItem(key) : AsyncStorage.setItem(key, text));
}

export async function eraseDrafts(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await Promise.all(
    keys.filter((key) => key.startsWith(PREFIX)).map((key) => AsyncStorage.removeItem(key)),
  );
}
