import type { Conversation, ConversationSummary } from '@ismou-workspace/artemis-contracts';
import { QueryClient, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import {
  getCapabilities,
  getConversation,
  getPreferences,
  listConversations,
  listMemoryFiles,
  listProjectFiles,
  listProjects,
  listServices,
  listSkills,
} from './artemis';
import { ApiError } from './client';

/** What the app keeps of Artemis, by key: every list and record it shows. */
export const keys = {
  capabilities: ['capabilities'] as const,
  conversations: ['conversations'] as const,
  conversation: (id: string) => ['conversation', id] as const,
  projects: ['projects'] as const,
  projectFiles: (id: string) => ['project-files', id] as const,
  preferences: ['preferences'] as const,
  memory: ['memory'] as const,
  memoryFile: (id: string) => ['memory', id] as const,
  skills: ['skills'] as const,
  services: ['services'] as const,
  search: (query: string) => ['search', query] as const,
};

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Artemis refusing (not found, not allowed) won't change by asking again.
        retry: (count, error) => !(error instanceof ApiError && error.status < 500) && count < 2,
      },
    },
  });
}

export const useCapabilities = () =>
  useQuery({ queryKey: keys.capabilities, queryFn: getCapabilities, staleTime: 5 * 60_000 });

export const useConversations = () =>
  useQuery({ queryKey: keys.conversations, queryFn: listConversations });

/** A conversation; read again often while an answer is written elsewhere. */
export const useConversation = (id: string | undefined) =>
  useQuery({
    queryKey: keys.conversation(id ?? ''),
    queryFn: () => getConversation(id ?? ''),
    enabled: id !== undefined,
  });

export const useProjects = () => useQuery({ queryKey: keys.projects, queryFn: listProjects });

export const useProjectFiles = (projectId: string) =>
  useQuery({ queryKey: keys.projectFiles(projectId), queryFn: () => listProjectFiles(projectId) });

export const usePreferences = () =>
  useQuery({ queryKey: keys.preferences, queryFn: getPreferences });

export const useMemoryFiles = () => useQuery({ queryKey: keys.memory, queryFn: listMemoryFiles });

export const useSkills = () => useQuery({ queryKey: keys.skills, queryFn: listSkills });

/** The services, for administrators: a 403 for anyone else, which hides their settings. */
export const useServices = () =>
  useQuery({ queryKey: keys.services, queryFn: listServices, retry: false });

/**
 * Reads again the list of conversations, and the conversation `id` with it: an answer started,
 * ended, or titled it.
 */
export function useRefreshConversation() {
  const client = useQueryClient();
  return useCallback(
    async (id?: string) => {
      await Promise.all([
        client.invalidateQueries({ queryKey: keys.conversations }),
        id === undefined
          ? undefined
          : client.invalidateQueries({ queryKey: keys.conversation(id) }),
      ]);
    },
    [client],
  );
}

/** Puts a conversation read in place (a version chosen) and its summary in the list. */
export function useStoreConversation() {
  const client = useQueryClient();
  return useCallback(
    (conversation: Conversation) => {
      client.setQueryData(keys.conversation(conversation.id), conversation);
      client.setQueryData<ConversationSummary[]>(keys.conversations, (list) =>
        list?.map((it) => (it.id === conversation.id ? { ...it, title: conversation.title } : it)),
      );
    },
    [client],
  );
}
