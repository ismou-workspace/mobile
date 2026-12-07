import {
  Alert,
  Button,
  ChatsCircle,
  DotsThreeVertical,
  EmptyState,
  gutter,
  IconButton,
  messages,
  Panel,
  RowSkeleton,
  Screen,
  Stack,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { DrawerActions } from 'expo-router/react-navigation';
import { ApiError } from '../../../api/client';
import { useCapabilities, useConversation } from '../../../api/queries';
import { ConversationChat } from '../../../features/chat/conversation-chat';
import { titleOf, useConversationMenu } from '../../../features/conversations/conversation-menu';
import { texts } from '../../../texts';

const t = texts.conversations;

/** One conversation, the version shown; `focus`, a message to bring into view (from the search). */
export default function ConversationScreen() {
  const navigation = useNavigation();
  const router = useRouter();
  const { id, focus } = useLocalSearchParams<{ id: string; focus?: string }>();
  const conversation = useConversation(id);
  const canSend = useCapabilities().data?.assistant ?? true;
  const menu = useConversationMenu(() => router.navigate('/'));
  const data = conversation.data?.id === id ? conversation.data : undefined;

  const content = data ? (
    // Another conversation starts afresh: its composer, its effort, its attachments.
    <ConversationChat key={id} conversation={data} canSend={canSend} focusMessageId={focus} />
  ) : conversation.error instanceof ApiError && conversation.error.status === 404 ? (
    <EmptyState
      icon={ChatsCircle}
      title={t.notFound}
      description={t.notFoundDescription}
      action={<Button label={t.startNew} variant="outline" onPress={() => router.navigate('/')} />}
    />
  ) : conversation.error ? (
    <Alert
      tone="danger"
      icon={WarningCircle}
      title={t.loadFailed}
      description={conversation.error.message}
      action={
        <Button
          label={messages.tryAgain}
          size="sm"
          variant="outline"
          onPress={() => void conversation.refetch()}
        />
      }
    />
  ) : (
    <>
      <RowSkeleton />
      <RowSkeleton />
    </>
  );

  return (
    <Screen
      title={data ? titleOf(data) : ''}
      onMenu={() => navigation.dispatch(DrawerActions.openDrawer())}
      actions={
        data ? (
          <IconButton
            icon={DotsThreeVertical}
            label={texts.phone.conversationMenu}
            onPress={() => menu.open(data)}
          />
        ) : undefined
      }
    >
      <Panel>{data ? content : <Stack style={{ padding: gutter }}>{content}</Stack>}</Panel>
      {menu.sheets}
    </Screen>
  );
}
