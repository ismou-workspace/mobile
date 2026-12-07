import { TEMPORARY_MODES, type TemporaryMode } from '@ismou-workspace/artemis-contracts';
import {
  Button,
  ChoiceSheet,
  ColorDot,
  Detective,
  IconButton,
  Inline,
  Mascot,
  Panel,
  Screen,
  Stack,
  Text,
} from '@ismou-workspace/mobile-ui';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { DrawerActions } from 'expo-router/react-navigation';
import { useState } from 'react';
import { useCapabilities, useProjects, useServices } from '../../api/queries';
import { ConversationChat } from '../../features/chat/conversation-chat';
import { TemporaryChatIntro } from '../../features/chat/temporary-chat';
import { texts } from '../../texts';

const t = texts.chat;

const modeChoices = TEMPORARY_MODES.map((value) => ({
  value,
  label: t.temporary.modes[value],
  description: t.temporary.hints[value],
}));

/** Before the first message: the mascot, the project the conversation starts in, and why it can't answer yet when it can't. */
function ChatIntro({
  canSend,
  temporary,
  projectId,
}: {
  canSend: boolean;
  temporary: TemporaryMode | undefined;
  projectId: string | undefined;
}) {
  const router = useRouter();
  const project = useProjects().data?.find((it) => it.id === projectId);
  // Only administrators read the services.
  const administrator = useServices().isSuccess;
  return (
    <Stack gap="lg" align="center">
      <Mascot size={96} />
      {project ? (
        <Inline gap="sm">
          <ColorDot color={project.color} />
          <Text variant="heading">{project.name}</Text>
        </Inline>
      ) : null}
      {canSend && temporary ? <TemporaryChatIntro mode={temporary} /> : null}
      {canSend ? null : (
        <Stack gap="md" align="center">
          <Text tone="muted" align="center">
            {administrator ? t.intro.unavailableForAdministrators : t.intro.unavailable}
          </Text>
          {administrator ? (
            <Button
              label={t.intro.setUp}
              variant="outline"
              onPress={() => router.push('/settings/admin')}
            />
          ) : null}
        </Stack>
      )}
    </Stack>
  );
}

/** A new conversation: its first message starts it, kept or temporary, in a project or not. */
export default function NewConversation() {
  const navigation = useNavigation();
  const router = useRouter();
  const { project } = useLocalSearchParams<{ project?: string }>();
  const projectId = project || undefined;
  // Until Artemis says otherwise, it can answer: the composer doesn't flicker on.
  const canSend = useCapabilities().data?.assistant ?? true;
  const [temporary, setTemporary] = useState<TemporaryMode>();
  const [lastMode, setLastMode] = useState<TemporaryMode>('personalized');
  const [choosingMode, setChoosingMode] = useState(false);
  // A conversation started: this screen starts afresh for the next one.
  const [round, setRound] = useState(0);
  const mode = projectId ? undefined : temporary;

  return (
    <Screen
      onMenu={() => navigation.dispatch(DrawerActions.openDrawer())}
      actions={
        canSend && !projectId ? (
          <>
            {mode ? (
              <Button
                label={t.temporary.modes[mode]}
                variant="ghost"
                size="sm"
                onPress={() => setChoosingMode(true)}
              />
            ) : null}
            <IconButton
              icon={Detective}
              label={t.temporary.title}
              active={mode !== undefined}
              onPress={() => setTemporary(mode ? undefined : lastMode)}
            />
          </>
        ) : undefined
      }
    >
      <Panel>
        <ConversationChat
          key={`${round}-${projectId ?? ''}`}
          canSend={canSend}
          projectId={projectId}
          temporary={mode}
          intro={<ChatIntro canSend={canSend} temporary={mode} projectId={projectId} />}
          onStarted={(id) => {
            router.navigate(`/c/${id}`);
            setTemporary(undefined);
            setRound((it) => it + 1);
          }}
        />
      </Panel>
      <ChoiceSheet
        open={choosingMode}
        onClose={() => setChoosingMode(false)}
        title={t.temporary.title}
        choices={modeChoices}
        value={mode}
        onChange={(next) => {
          setLastMode(next);
          setTemporary(next);
        }}
      />
    </Screen>
  );
}
