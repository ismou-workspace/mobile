import type { ArtemisUIMessage, TurnInput } from '@ismou-workspace/artemis-contracts';
import {
  attachedEntitiesOf,
  attachedFilesOf,
  fileIdOf,
} from '@ismou-workspace/artemis-contracts/client';

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A message to send after `parentId`. */
export function messageTurn(
  parentId: string | null,
  content: { text: string; fileIds: string[]; entities: AttachedEntities },
): TurnInput {
  return { kind: 'message', parentId, ...content, timeZone: timeZone() };
}

type AttachedEntities = Extract<TurnInput, { kind: 'message' }>['entities'];

/** A message written again as a new version, with what it carried. */
export function editedTurn(message: ArtemisUIMessage, text: string): TurnInput {
  return messageTurn(message.metadata?.parentId ?? null, {
    text,
    fileIds: attachedFilesOf(message.parts).flatMap((part) => fileIdOf(part.url) ?? []),
    entities: attachedEntitiesOf(message.parts).map(({ type, providerId, ownerId, id, via }) => ({
      type,
      providerId,
      ownerId,
      id,
      via,
    })),
  });
}

/** The messages of the thread with the answer being written in its place. */
export function withAnswer(
  kept: readonly ArtemisUIMessage[],
  answer: ArtemisUIMessage | undefined,
): ArtemisUIMessage[] {
  if (!answer) return [...kept];
  return kept.some((message) => message.id === answer.id)
    ? kept.map((message) => (message.id === answer.id ? answer : message))
    : [...kept, answer];
}

/** A message just sent, shown at once, before the server holds it. */
export function sentMessage(
  parentId: string | null,
  text: string,
  now = new Date(),
): ArtemisUIMessage {
  const id = `sent-${now.getTime()}`;
  return {
    id,
    role: 'user',
    parts: text === '' ? [] : [{ type: 'text', text }],
    metadata: { parentId, versionIds: [id], createdAt: now.toISOString() },
  };
}
