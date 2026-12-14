import type { Href } from 'expo-router';

/*
 * The screens' addresses. Drawer screens stay mounted: a screen opened afresh (a new chat, a
 * form) carries `session`, a new value each time, so it starts over instead of showing what it
 * last held.
 */

const fresh = () => String(Date.now());

/** A new conversation, in a project if `projectId` is given. */
export function newConversationHref(projectId?: string): Href {
  const query = new URLSearchParams({ session: fresh() });
  if (projectId) query.set('projectId', projectId);
  return `/new?${query}` as Href;
}

/** A conversation, at one of its messages if `messageId` is given (a search's hit). */
export function conversationHref(conversationId: string, messageId?: string): Href {
  const path = `/c/${encodeURIComponent(conversationId)}`;
  return (messageId ? `${path}?${new URLSearchParams({ message: messageId })}` : path) as Href;
}

/** A project: its conversations, its files, a new conversation in it. */
export function projectHref(projectId: string): Href {
  return `/projects/${encodeURIComponent(projectId)}` as Href;
}

/**
 * The project form: a new project, or `projectId`'s. A new one may take a conversation in once
 * created (`moveConversationId`).
 */
export function projectFormHref(
  options: { projectId?: string; moveConversationId?: string } = {},
): Href {
  const query = new URLSearchParams({ session: fresh() });
  if (options.projectId) query.set('id', options.projectId);
  if (options.moveConversationId) query.set('moveConversation', options.moveConversationId);
  return `/projects/form?${query}` as Href;
}

/** Renaming a conversation, then back to `back` (the screen it was asked from). */
export function renameHref(conversationId: string, back: string): Href {
  return `/rename?${new URLSearchParams({ id: conversationId, back, session: fresh() })}` as Href;
}
