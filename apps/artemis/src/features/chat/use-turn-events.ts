import {
  type AssistantPart,
  TURN_EVENT_NAME,
  type TurnEvent,
  TurnEventSchema,
} from '@ismou-workspace/artemis-contracts';
import { invalidateAccessToken } from '@ismou-workspace/mobile-account';
import { fetch as streamingFetch } from 'expo/fetch';
import { useEffect, useState } from 'react';
import { turnPath } from '../../api/artemis';
import { getArtemisAccess } from '../../api/client';
import { useRefreshConversation } from '../../api/queries';

/** The parts of an answer being written, once one of its events applied. */
export function applyTurnEvent(
  parts: readonly AssistantPart[],
  event: TurnEvent,
): readonly AssistantPart[] {
  if (event.type === 'part') {
    const next = [...parts];
    next[event.index] = event.part;
    return next;
  }
  if (event.type === 'delta') {
    const part = parts[event.index];
    if (part?.kind !== 'text' && part?.kind !== 'thinking') return parts;
    const next = [...parts];
    next[event.index] = { ...part, text: part.text + event.text };
    return next;
  }
  return parts;
}

/** How long to wait before following again a stream that dropped. */
const RETRY_MS = 1500;

/** The events of one server-sent event stream's text, and what is left of an event cut short. */
function readEvents(buffer: string): { events: string[]; rest: string } {
  const blocks = buffer.split(/\r?\n\r?\n/);
  const rest = blocks.pop() ?? '';
  const events = blocks.flatMap((block) => {
    let name = 'message';
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) name = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
    return name === TURN_EVENT_NAME && data.length > 0 ? [data.join('\n')] : [];
  });
  return { events, rest };
}

/**
 * The answer being written in the conversation, as it is written: its parts so far while
 * `running`, `undefined` otherwise. Each connection replays the answer from its first event (a
 * conversation opened late catches up); a stream that drops is followed again. Once the answer
 * ends, the conversation is read again: it holds the answer whole.
 */
export function useTurnEvents(
  conversationId: string | undefined,
  running: boolean,
): readonly AssistantPart[] | undefined {
  const refresh = useRefreshConversation();
  const [parts, setParts] = useState<readonly AssistantPart[]>();

  useEffect(() => {
    if (!running || conversationId === undefined) return;
    const controller = new AbortController();
    const { signal } = controller;

    const follow = async (): Promise<'ended' | 'dropped'> => {
      const access = await getArtemisAccess();
      const response = await streamingFetch(`${access.url}${turnPath(conversationId)}`, {
        headers: { Authorization: `Bearer ${access.token}`, Accept: 'text/event-stream' },
        signal,
      });
      if (response.status === 401) {
        await invalidateAccessToken(access.token);
        return 'dropped';
      }
      // No answer is being written any more: it ended in between.
      if (response.status === 204 || !response.ok || !response.body) return 'ended';
      setParts([]);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) return 'dropped';
        buffer += decoder.decode(value, { stream: true });
        const { events, rest } = readEvents(buffer);
        buffer = rest;
        for (const data of events) {
          const event = TurnEventSchema.safeParse(JSON.parse(data));
          if (!event.success) continue;
          if (event.data.type === 'title') void refresh();
          else if (event.data.type === 'end') return 'ended';
          else {
            const applied = event.data;
            setParts((current) => applyTurnEvent(current ?? [], applied));
          }
        }
      }
    };

    void (async () => {
      while (!signal.aborted) {
        const outcome = await follow().catch(() => 'dropped' as const);
        if (signal.aborted) return;
        if (outcome === 'ended') {
          await refresh(conversationId);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
      }
    })();

    return () => {
      controller.abort();
      setParts(undefined);
    };
  }, [conversationId, running, refresh]);

  return running ? parts : undefined;
}
