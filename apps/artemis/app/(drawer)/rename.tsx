import { ConversationUpdateSchema } from '@ismou-workspace/artemis-contracts';
import { useConversations, useUpdateConversation } from '@ismou-workspace/artemis-contracts/client';
import { BackButton, Button, Field, Loading, notify, useColors } from '@ismou-workspace/mobile-ui';
import { useSharedMessages } from '@ismou-workspace/translations/react';
import { type Href, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useMessages } from '@/translations';

/** The longest title a conversation takes (`ConversationUpdateSchema`). */
const MAX_TITLE_LENGTH = 200;

type RenameParams = { id: string; back?: string; session?: string };

/**
 * Renames a conversation, from its sheet of actions: a screen rather than a field in the sheet,
 * so the keyboard keeps it in view. Saved, or left, it goes back to `back`: the screen the sheet
 * was opened on.
 */
export default function RenameScreen() {
  const { id, back, session } = useLocalSearchParams<RenameParams>();
  const conversations = useConversations();
  const conversation = conversations.data?.find((found) => found.id === id);
  if (conversations.isPending) return <Loading />;
  // Drawer screens stay mounted: each opening (`session`) starts a fresh form.
  return (
    <RenameForm
      key={`${id}:${session}`}
      id={id}
      title={conversation?.title ?? ''}
      back={(back || '/new') as Href}
    />
  );
}

function RenameForm({ id, title, back }: { id: string; title: string; back: Href }) {
  const colors = useColors();
  const t = useMessages();
  const shared = useSharedMessages();
  const router = useRouter();
  const navigation = useNavigation();
  const rename = useUpdateConversation();
  const [name, setName] = useState(title);
  const [error, setError] = useState<string>();

  useLayoutEffect(() => {
    navigation.setOptions({
      title: t.conversations.rename.title,
      headerLeft: () => <BackButton onPress={() => router.navigate(back)} />,
    });
  }, [navigation, router, back, t.conversations.rename.title]);

  const save = () => {
    const parsed = ConversationUpdateSchema.safeParse({ title: name });
    if (!parsed.success) {
      setError(t.conversations.rename.invalidTitle);
      return;
    }
    setError(undefined);
    rename.mutate(
      { conversationId: id, update: parsed.data },
      {
        onSuccess: () => router.navigate(back),
        onError: () => notify(t.conversations.rename.failed),
      },
    );
  };

  return (
    <KeyboardAwareScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.form}
      keyboardShouldPersistTaps="handled"
    >
      <Field
        label={t.conversations.rename.name}
        value={name}
        onChangeText={setName}
        maxLength={MAX_TITLE_LENGTH}
        editable={!rename.isPending}
        autoFocus
        selectTextOnFocus
        returnKeyType="done"
        onSubmitEditing={save}
        error={error}
      />
      <Button label={shared.common.save} onPress={save} busy={rename.isPending} />
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, padding: 16 },
});
