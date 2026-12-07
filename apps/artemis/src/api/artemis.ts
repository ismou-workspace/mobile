import {
  ARTEMIS_API_PATHS,
  CapabilitiesSchema,
  ConversationFileSchema,
  ConversationSchema,
  ConversationSummarySchema,
  type ConversationUpdate,
  ImageResultSchema,
  MemoryFileContentSchema,
  type MemoryFileInput,
  MemoryFileSchema,
  type PreferencesInput,
  PreferencesSchema,
  ProductLookupSchema,
  ProjectFileSchema,
  type ProjectInput,
  ProjectSchema,
  type SearchQuery,
  SearchResultsSchema,
  type Service,
  type ServiceInput,
  ServiceSettingSchema,
  SkillSchema,
  type SkillUpdate,
  TranscriptionSchema,
  type TurnInput,
  TurnStartedSchema,
} from '@ismou-workspace/artemis-contracts';
import { z } from 'zod';
import { apiPath, formWith, type LocalFile, requestJson, requestNothing } from './client';

/* Artemis's API (`ARTEMIS_API_PATHS`), as the phone calls it. */

const P = ARTEMIS_API_PATHS;
const withConversation = (route: string, conversationId: string) =>
  apiPath(route, { conversationId });

export const getCapabilities = () => requestJson(P.capabilities, CapabilitiesSchema);

// Conversations

export const listConversations = () =>
  requestJson(P.conversations, z.array(ConversationSummarySchema));

export const getConversation = (conversationId: string) =>
  requestJson(withConversation(P.conversation, conversationId), ConversationSchema);

export const updateConversation = (conversationId: string, update: ConversationUpdate) =>
  requestJson(withConversation(P.conversation, conversationId), ConversationSummarySchema, {
    method: 'PATCH',
    json: update,
  });

export const deleteConversation = (conversationId: string) =>
  requestNothing(withConversation(P.conversation, conversationId), { method: 'DELETE' });

export const keepConversationAlive = (conversationId: string) =>
  requestNothing(withConversation(P.keepAlive, conversationId), { method: 'POST' });

export const selectBranch = (conversationId: string, messageId: string) =>
  requestJson(withConversation(P.branch, conversationId), ConversationSchema, {
    method: 'PUT',
    json: { messageId },
  });

/** Starts an answer: in a new conversation without `conversationId`. */
export const startTurn = (conversationId: string | undefined, input: TurnInput) =>
  requestJson(
    conversationId === undefined ? P.conversations : withConversation(P.turns, conversationId),
    TurnStartedSchema,
    { method: 'POST', json: input },
  );

export const stopTurn = (conversationId: string) =>
  requestNothing(withConversation(P.turn, conversationId), { method: 'DELETE' });

/** Where the answer being written streams from. */
export const turnPath = (conversationId: string) => withConversation(P.turn, conversationId);

// Files

export const uploadFile = (file: LocalFile) =>
  requestJson(P.files, ConversationFileSchema, { method: 'POST', body: formWith('file', file) });

export const fileContentPath = (fileId: string) => apiPath(P.fileContent, { fileId });

export const transcribe = async (audio: LocalFile, locale: string) =>
  (
    await requestJson(P.transcriptions, TranscriptionSchema, {
      method: 'POST',
      body: formWith('audio', audio, { locale }),
    })
  ).text;

// Visuals

export const searchImages = (query: string, count: number) =>
  requestJson(
    `${P.imageSearch}?${new URLSearchParams({ query, count: String(count) })}`,
    z.array(ImageResultSchema),
  );

export const lookUpProduct = (name: string, link: string | undefined) =>
  requestJson(
    `${P.productLookup}?${new URLSearchParams(link ? { name, link } : { name })}`,
    ProductLookupSchema,
  );

export const picturePath = (pictureId: string) => apiPath(P.picture, { pictureId });

// Search

export const search = ({ q = '', kind }: SearchQuery) =>
  requestJson(
    `${P.search}?${new URLSearchParams(kind ? { q, kind } : { q })}`,
    SearchResultsSchema,
  );

// Projects

export const listProjects = () => requestJson(P.projects, z.array(ProjectSchema));

export const createProject = (input: ProjectInput) =>
  requestJson(P.projects, ProjectSchema, { method: 'POST', json: input });

export const updateProject = (projectId: string, input: ProjectInput) =>
  requestJson(apiPath(P.project, { projectId }), ProjectSchema, { method: 'PATCH', json: input });

export const deleteProject = (projectId: string) =>
  requestNothing(apiPath(P.project, { projectId }), { method: 'DELETE' });

export const listProjectFiles = (projectId: string) =>
  requestJson(apiPath(P.projectFiles, { projectId }), z.array(ProjectFileSchema));

export const uploadProjectFile = (projectId: string, file: LocalFile) =>
  requestJson(apiPath(P.projectFiles, { projectId }), ProjectFileSchema, {
    method: 'POST',
    body: formWith('file', file),
  });

export const deleteProjectFile = (projectId: string, fileId: string) =>
  requestNothing(apiPath(P.projectFile, { projectId, fileId }), { method: 'DELETE' });

export const projectFileContentPath = (projectId: string, fileId: string) =>
  apiPath(P.projectFileContent, { projectId, fileId });

// Preferences, memory, skills

export const getPreferences = () => requestJson(P.preferences, PreferencesSchema);

export const savePreferences = (input: PreferencesInput) =>
  requestJson(P.preferences, PreferencesSchema, { method: 'PUT', json: input });

export const listMemoryFiles = () => requestJson(P.memoryFiles, z.array(MemoryFileSchema));

export const forgetEverything = () => requestNothing(P.memoryFiles, { method: 'DELETE' });

export const getMemoryFile = (fileId: string) =>
  requestJson(apiPath(P.memoryFile, { fileId }), MemoryFileContentSchema);

export const saveMemoryFile = (fileId: string, input: MemoryFileInput) =>
  requestJson(apiPath(P.memoryFile, { fileId }), MemoryFileSchema, { method: 'PUT', json: input });

export const deleteMemoryFile = (fileId: string) =>
  requestNothing(apiPath(P.memoryFile, { fileId }), { method: 'DELETE' });

export const listSkills = () => requestJson(P.skills, z.array(SkillSchema));

export const uploadSkill = (file: LocalFile) =>
  requestJson(P.skills, SkillSchema, { method: 'POST', body: formWith('file', file) });

export const updateSkill = (skillId: string, update: SkillUpdate) =>
  requestJson(apiPath(P.skill, { skillId }), SkillSchema, { method: 'PATCH', json: update });

export const deleteSkill = (skillId: string) =>
  requestNothing(apiPath(P.skill, { skillId }), { method: 'DELETE' });

// Administration

export const listServices = () => requestJson(P.services, z.array(ServiceSettingSchema));

export const saveService = (service: Service, input: ServiceInput) =>
  requestJson(apiPath(P.service, { service }), ServiceSettingSchema, {
    method: 'PUT',
    json: input,
  });

export const removeService = (service: Service) =>
  requestNothing(apiPath(P.service, { service }), { method: 'DELETE' });
