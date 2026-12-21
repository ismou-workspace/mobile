import type { EntityChangeOperation, Service } from '@ismou-workspace/artemis-contracts';
import { TOOL_STEP_MESSAGES } from '@ismou-workspace/artemis-contracts/client';

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/**
 * Every text of Artemis's Android app, in English (the source). Shared texts (`common`, the
 * design system's) come from `@ismou-workspace/translations`.
 */
export const en = {
  account: {
    manage: 'Ismou account',
    manageDescription: 'Sign out or sign in again, with the Ismou app.',
    openFailed: 'The Ismou app couldn’t be opened',
  },
  error: {
    title: 'Something went wrong',
    description: 'Artemis ran into a problem. Try again.',
    retry: 'Try again',
  },
  layout: {
    appName: 'Artemis',
    navigation: 'Artemis',
    settings: 'Settings',
    backToArtemis: 'Back to Artemis',
    /** The sidebar's way to the search. */
    search: 'Search',
    conversationsFailed: 'The conversations could not be loaded',
  },
  /** The side chats: the conversations opened beside Artemis's main chat. */
  chats: {
    section: 'Side chats',
    new: 'New chat',
    none: 'The chats you start on the side show here.',
    unread: 'New answer',
  },
  conversations: {
    untitled: 'New conversation',
    loadFailed: 'The conversation could not be loaded',
    rename: {
      title: 'Rename the conversation',
      name: 'Name',
      invalidTitle: 'Give it a name of 200 characters at most.',
      failed: 'The conversation could not be renamed',
    },
    delete: {
      title: (title: string) => `Delete “${title}”?`,
      description:
        'The conversation goes for good, with its files and what Artemis remembered from it.',
      failed: 'The conversation could not be deleted',
    },
    running: 'Artemis is answering',
    unread: 'New answer',
  },
  chat: {
    placeholder: 'Ask anything',
    attach: 'Attach',
    uploadFiles: 'Upload files',
    /** The `+` menu: one of the types the person's apps provide. */
    addEntities: (plural: string) => `Add ${plural}`,
    /** The page the message is written from, in the assistant's dock. */
    dropFiles: 'Drop files to attach them',
    send: 'Send',
    editMessage: 'Your message',
    copy: 'Copy',
    copied: 'Copied',
    edit: 'Edit',
    retry: 'Write again',
    stopped: 'Stopped.',
    answerFailed: 'The answer failed',
    sendFailed: 'Something went wrong',
    unknownError: 'Something went wrong.',
    /** The line under the agent's name while an answer is written: what it is doing now. */
    status: {
      searching: 'Searching the web…',
      code: 'Running code…',
      memory: 'Consulting its memory…',
      drawing: 'Drawing a picture…',
      thinking: 'Thinking…',
      working: 'Working…',
    },
    /** A message sent while an answer is written: shown until the answer takes it in. */
    steerPending: 'Sent to Artemis, taken into account at its next step',
    /** Under the last message the assistant has taken in. */
    seen: 'Seen',
    attachmentTooLarge: (name: string, megabytes: number) =>
      `${name} is larger than ${megabytes} MB.`,
    attachmentFailed: (name: string, reason: string) => `${name} could not be attached: ${reason}`,
    dictationFailed: 'Your dictation could not be written',
    intro: {
      mascot: 'Artemis',
      unavailable: 'An administrator needs to give Artemis its Melious key before it can answer.',
      unavailableForAdministrators: 'Give Artemis its Melious key in the settings to start.',
      setUp: 'Open the settings',
    },
    activity: {
      working: 'Working',
      workingFor: (duration: string) => `Working ${duration}`,
      workedFor: (duration: string) => `Worked for ${duration}`,
      thought: 'Thought',
      thoughtFor: (duration: string) => `Thought for ${duration}`,
      thoughtBriefly: 'Thought for less than a second',
      thinking: 'Thinking',
      thinkingFor: (duration: string) => `Thinking ${duration}`,
      steps: (count: number) => plural(count, '1 step', `${count} steps`),
      /** "12s", "5m 32s". */
      duration: (seconds: number) =>
        seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`,
    },
    tools: TOOL_STEP_MESSAGES.en,
    /** A change the person confirms before it is made. */
    confirmation: {
      titles: {
        create: 'Add this?',
        update: 'Change this?',
        delete: 'Delete this?',
        operate: 'Do this?',
      } satisfies Record<EntityChangeOperation, string>,
      allow: 'Allow',
      deny: 'Deny',
      allowAll: 'Allow every change for the rest of this answer',
      expires: 'Without an answer within 10 minutes, nothing is changed.',
      empty: 'Empty',
      failed: 'Your answer could not be sent',
    },
  },
  /** The phone's chat: its composer, its thread and their sheets. */
  thread: {
    reaction: 'Artemis reacted',
    emptyTitle: 'What do you want to know?',
    emptyBody: 'Ask a question, add a file, or dictate your message.',
    stop: 'Stop the answer',
    photos: 'Photos',
    camera: 'Take a photo',
    files: 'Files',
    remove: (name: string) => `Remove ${name}`,
    uploading: (name: string) => `Uploading ${name}`,
    dictate: 'Dictate',
    dictateHint: 'Hold to dictate while you hold',
    stopDictation: 'Stop dictation',
    cancelDictation: 'Cancel dictation',
    sendDictation: 'Send what you dictated',
    recording: 'Recording',
    transcribing: 'Transcribing',
    microphoneDenied: 'Allow the microphone in your phone’s settings to dictate.',
    editing: 'Editing your message',
    stopEditing: 'Stop editing',
    discardTitle: 'Discard your changes?',
    discardDescription: 'The message stays as it was.',
    keepEditing: 'Keep editing',
    discard: 'Discard',
    jumpToLatest: 'Go to the latest message',
    previousVersion: 'Previous version',
    nextVersion: 'Next version',
    version: (index: number, count: number) => `${index}/${count}`,
    options: 'Long press for options',
    conversationActions: 'Conversation actions',
    entitiesUnavailable: (names: string) => `${names} can’t be reached right now.`,
  },
  /** What an answer shows of the files it made. */
  answer: {
    openFile: (name: string) => `Open ${name}`,
    downloadFile: (name: string) => `Download ${name}`,
    fileUnavailable: 'The file could not be opened',
  },
  visuals: {
    loadingImages: 'Loading pictures',
    rating: (rating: number) => `${rating} / 5`,
  },
  search: {
    placeholder: 'Search in Artemis',
    conversations: 'Conversations',
    messages: 'Messages',
    recent: 'Recent conversations',
    title: 'Search',
    empty: 'Nothing found',
    emptyDescription: 'Try other words.',
    failed: 'The search failed',
  },
  settings: {
    title: 'Settings',
    description: 'How Artemis answers you, and what it remembers.',
    tabs: {
      general: 'General',
      memory: 'Memory',
      skills: 'Skills',
      conversations: 'Conversations',
      administration: 'Administration',
    },
    preferences: {
      title: 'Your preferences',
      description: 'They apply to every conversation you start.',
      loadFailed: 'Your preferences could not be loaded',
      memory: 'Remember what I tell Artemis',
      memoryHint:
        'Artemis notes what it learns about you as you talk, and recalls it in new conversations.',
      saved: 'Preferences saved',
      saveFailed: 'Your preferences could not be saved',
    },
    memory: {
      title: 'Memory',
      description:
        'What Artemis noted about you, in its own files. Read them, correct them, or forget them.',
      loading: 'Loading memory',
      loadFailed: 'Memory could not be loaded',
      empty: 'Nothing remembered yet',
      emptyDescription: 'Artemis notes what is worth remembering as you talk.',
      updated: (date: string) => `Updated ${date}`,
      forget: (name: string) => `Forget ${name}`,
      forgetFailed: 'Artemis could not forget it',
      fileDescription: 'Artemis reads this file in new conversations. Correct it as you like.',
      content: 'Content',
      tooLong: (max: number) => `At most ${max} characters.`,
      saveFailed: 'The file could not be saved',
    },
    skills: {
      title: 'Skills',
      description:
        'Instructions, scripts and resources Artemis uses for specific tasks, each in a folder with a SKILL.md file. Anthropic’s skills also let it create Excel, PowerPoint, Word and PDF files.',
      add: 'Add a skill',
      addHint:
        'A .zip of the skill’s folder, or just its SKILL.md. A skill with the same name as an existing one replaces it.',
      loading: 'Loading skills',
      loadFailed: 'The skills could not be loaded',
      empty: 'You have no skills yet',
      emptyDescription: 'Add one to show Artemis how you want a task done.',
      off: 'Off',
      turnOn: (name: string) => `Turn ${name} on`,
      turnOff: (name: string) => `Turn ${name} off`,
      remove: (name: string) => `Remove ${name}`,
      tooLarge: (megabytes: number) => `A skill can’t be larger than ${megabytes} MB.`,
      full: (max: number) => `You can’t have more than ${max} skills: remove one first.`,
      uploadFailed: 'The skill could not be added',
      updateFailed: 'The skill could not be changed',
      removeFailed: 'The skill could not be removed',
    },
    conversations: {
      title: 'Delete all conversations',
      description:
        'Every conversation goes for good, with its files and what Artemis remembered from them. Artemis’s main chat starts again, empty.',
      open: 'Delete all conversations',
      dialogTitle: 'Delete every conversation?',
      dialogDescription:
        'Your main chat and all your side chats go for good. This cannot be undone.',
      confirm: 'Delete everything',
      failed: 'The conversations could not be deleted',
    },
    forgetAll: {
      sectionTitle: 'Forget everything',
      sectionDescription: 'Artemis forgets all it remembers about you. Your conversations stay.',
      open: 'Forget everything',
      title: 'Forget everything?',
      description: 'Every file of Artemis’s memory of you goes for good.',
      confirm: 'Forget everything',
      failed: 'Artemis could not forget',
    },
    services: {
      title: 'Services',
      description:
        'The services Artemis reaches, for everyone: only administrators see and set them.',
      loadFailed: 'The services could not be loaded',
      names: {
        melious: 'Melious',
        mistral: 'Mistral',
        brave: 'Brave Search',
        openai: 'OpenAI',
      } satisfies Record<Service, string>,
      descriptions: {
        melious:
          'GLM 5.3 Flash answers, searches the web, runs code and transcribes speech. Artemis needs it to work at all.',
        mistral: 'Mistral’s models can answer in place of Melious’s, as administrators choose.',
        brave:
          'Image search: Artemis shows pictures and products. Up to three keys are used in turn: the credit error comes only when all of them are spent.',
        openai: 'Pictures drawn and edited (GPT Image).',
      } satisfies Record<Service, string>,
      removeDescriptions: {
        melious: 'Artemis stops answering and transcribing speech until Melious is set again.',
        mistral: 'Artemis stops answering with Mistral’s models.',
        brave: 'Answers stop showing pictures and products.',
        openai: 'Artemis stops drawing pictures.',
      } satisfies Record<Service, string>,
      configured: 'Set up',
      notConfigured: 'Not set up',
      keyCount: (count: number, limit: number) => `${count} of ${limit} keys set`,
      key: 'Key',
      keyReplaced: 'A new key replaces the saved one.',
      keyTooShort: (length: number) => `At least ${length} characters.`,
      saved: (name: string) => `${name} saved`,
      saveFailed: 'The service could not be saved',
      removeKey: (keyHint: string) => `Remove the key ending ${keyHint}?`,
      removeAll: 'Remove all keys',
      keyRemoveFailed: 'The key could not be removed',
      removeKeys: (count: number) =>
        count === 1 ? 'Its key is removed.' : `All ${count} keys are removed.`,
      removeTitle: (name: string) => `Remove ${name}?`,
      removeFailed: 'The service could not be removed',
    },
  },
};

export type ArtemisMessages = typeof en;
