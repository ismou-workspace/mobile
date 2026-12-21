import { TOOL_STEP_MESSAGES } from '@ismou-workspace/artemis-contracts/client';
import type { Translation } from '@ismou-workspace/translations';
import type { ArtemisMessages } from './en';

const plural = (count: number, one: string, many: string) => (count <= 1 ? one : many);

export const fr: Translation<ArtemisMessages> = {
  account: {
    manage: 'Compte Ismou',
    manageDescription: 'Se déconnecter ou se reconnecter, avec l’app Ismou.',
    openFailed: 'L’app Ismou n’a pas pu s’ouvrir',
  },
  error: {
    title: 'Un problème est survenu',
    description: 'Artemis a rencontré un problème. Réessayez.',
    retry: 'Réessayer',
  },
  layout: {
    appName: 'Artemis',
    navigation: 'Artemis',
    settings: 'Réglages',
    backToArtemis: 'Revenir à Artemis',
    search: 'Rechercher',
    conversationsFailed: 'Les conversations n’ont pas pu être chargées',
  },
  /** Les conversations secondaires : ouvertes à côté du chat principal d’Artemis. */
  chats: {
    section: 'Chats secondaires',
    new: 'Nouveau chat',
    none: 'Les chats que vous ouvrez à côté s’afficheront ici.',
    unread: 'Nouvelle réponse',
  },
  conversations: {
    untitled: 'Nouvelle conversation',
    loadFailed: 'La conversation n’a pas pu être chargée',
    rename: {
      title: 'Renommer la conversation',
      name: 'Nom',
      invalidTitle: 'Donnez-lui un nom de 200 caractères au maximum.',
      failed: 'La conversation n’a pas pu être renommée',
    },
    delete: {
      title: (title: string) => `Supprimer « ${title} » ?`,
      description:
        'La conversation disparaît définitivement, avec ses fichiers et ce qu’Artemis en a retenu.',
      failed: 'La conversation n’a pas pu être supprimée',
    },
    running: 'Artemis répond',
    unread: 'Nouvelle réponse',
  },
  chat: {
    placeholder: "Demandez n'importe quoi",
    attach: 'Joindre',
    uploadFiles: 'Importer des fichiers',
    addEntities: (plural: string) => `Ajouter ${plural}`,
    dropFiles: 'Déposez des fichiers pour les joindre',
    send: 'Envoyer',
    editMessage: 'Votre message',
    copy: 'Copier',
    copied: 'Copié',
    edit: 'Modifier',
    retry: 'Réécrire',
    stopped: 'Arrêtée.',
    answerFailed: 'La réponse a échoué',
    sendFailed: 'Un problème est survenu',
    unknownError: 'Un problème est survenu.',
    /** La ligne sous le nom de l’agent pendant qu’une réponse s’écrit : ce qu’il fait maintenant. */
    status: {
      searching: 'Recherche sur le web…',
      code: 'Exécution de code…',
      memory: 'Consultation de sa mémoire…',
      drawing: 'Dessin d’une image…',
      thinking: 'Réflexion…',
      working: 'Travail en cours…',
    },
    /** Un message envoyé pendant qu’une réponse s’écrit : affiché jusqu’à ce que la réponse le prenne en compte. */
    steerPending: 'Envoyé à Artemis, pris en compte à sa prochaine étape',
    /** Under the last message the assistant has taken in. */
    seen: 'Vu',
    attachmentTooLarge: (name: string, megabytes: number) => `${name} dépasse ${megabytes} Mo.`,
    attachmentFailed: (name: string, reason: string) => `${name} n’a pas pu être joint : ${reason}`,
    dictationFailed: 'Votre dictée n’a pas pu être écrite',
    intro: {
      mascot: 'Artemis',
      unavailable:
        'Un administrateur doit configurer la clé Melious d’Artemis avant qu’il puisse répondre.',
      unavailableForAdministrators:
        'Configurez la clé Melious d’Artemis dans les réglages pour commencer.',
      setUp: 'Ouvrir les réglages',
    },
    activity: {
      working: 'Travaille',
      workingFor: (duration: string) => `Travaille ${duration}`,
      workedFor: (duration: string) => `A travaillé pendant ${duration}`,
      thought: 'A réfléchi',
      thoughtFor: (duration: string) => `A réfléchi pendant ${duration}`,
      thoughtBriefly: 'A réfléchi moins d’une seconde',
      thinking: 'Réfléchit',
      thinkingFor: (duration: string) => `Réfléchit ${duration}`,
      steps: (count: number) => plural(count, '1 étape', `${count} étapes`),
      duration: (seconds: number) =>
        seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${seconds % 60} s`,
    },
    tools: TOOL_STEP_MESSAGES.fr,
    confirmation: {
      titles: {
        create: 'Ajouter ceci ?',
        update: 'Modifier ceci ?',
        delete: 'Supprimer ceci ?',
        operate: 'Faire ceci ?',
      },
      allow: 'Autoriser',
      deny: 'Refuser',
      allowAll: 'Autoriser chaque modification pour la suite de cette réponse',
      expires: 'Sans réponse sous 10 minutes, rien n’est modifié.',
      empty: 'Vide',
      failed: 'Votre réponse n’a pas pu être envoyée',
    },
  },
  thread: {
    reaction: 'Artemis a réagi',
    emptyTitle: 'Que voulez-vous savoir ?',
    emptyBody: 'Posez une question, ajoutez un fichier ou dictez votre message.',
    stop: 'Arrêter la réponse',
    photos: 'Photos',
    camera: 'Prendre une photo',
    files: 'Fichiers',
    remove: (name: string) => `Retirer ${name}`,
    uploading: (name: string) => `Envoi de ${name}`,
    dictate: 'Dicter',
    dictateHint: 'Maintenez pour dicter tant que vous appuyez',
    stopDictation: 'Arrêter la dictée',
    cancelDictation: 'Annuler la dictée',
    sendDictation: 'Envoyer ce que vous avez dicté',
    recording: 'Enregistrement',
    transcribing: 'Transcription',
    microphoneDenied: 'Autorisez le micro dans les réglages du téléphone pour dicter.',
    editing: 'Modification de votre message',
    stopEditing: 'Arrêter la modification',
    discardTitle: 'Abandonner vos modifications ?',
    discardDescription: 'Le message reste tel qu’il était.',
    keepEditing: 'Continuer',
    discard: 'Abandonner',
    jumpToLatest: 'Aller au dernier message',
    previousVersion: 'Version précédente',
    nextVersion: 'Version suivante',
    version: (index: number, count: number) => `${index}/${count}`,
    options: 'Appui long pour les options',
    conversationActions: 'Actions de la conversation',
    entitiesUnavailable: (names: string) => `${names} ne peut pas être joint pour l’instant.`,
  },
  answer: {
    openFile: (name: string) => `Ouvrir ${name}`,
    downloadFile: (name: string) => `Télécharger ${name}`,
    fileUnavailable: 'Le fichier n’a pas pu être ouvert',
  },
  visuals: {
    loadingImages: 'Chargement des images',
    rating: (rating: number) => `${rating} / 5`,
  },
  search: {
    placeholder: 'Rechercher dans Artemis',
    conversations: 'Conversations',
    messages: 'Messages',
    recent: 'Conversations récentes',
    title: 'Recherche',
    empty: 'Rien trouvé',
    emptyDescription: 'Essayez d’autres mots.',
    failed: 'La recherche a échoué',
  },
  settings: {
    title: 'Réglages',
    description: 'Comment Artemis vous répond, et ce qu’il retient.',
    tabs: {
      general: 'Général',
      memory: 'Mémoire',
      skills: 'Compétences',
      conversations: 'Conversations',
      administration: 'Administration',
    },
    preferences: {
      title: 'Vos préférences',
      description: 'Elles s’appliquent à chaque conversation que vous démarrez.',
      loadFailed: 'Vos préférences n’ont pas pu être chargées',
      memory: 'Retenir ce que je dis à Artemis',
      memoryHint:
        'Artemis note ce qu’il apprend de vous au fil des échanges, et s’en souvient dans les nouvelles conversations.',
      saved: 'Préférences enregistrées',
      saveFailed: 'Vos préférences n’ont pas pu être enregistrées',
    },
    memory: {
      title: 'Mémoire',
      description:
        'Ce qu’Artemis a noté de vous, dans ses propres fichiers. Lisez-les, corrigez-les ou oubliez-les.',
      loading: 'Chargement de la mémoire',
      loadFailed: 'La mémoire n’a pas pu être chargée',
      empty: 'Rien de retenu pour l’instant',
      emptyDescription: 'Artemis note ce qui mérite d’être retenu au fil des échanges.',
      updated: (date: string) => `Mis à jour ${date}`,
      forget: (name: string) => `Oublier ${name}`,
      forgetFailed: 'Artemis n’a pas pu l’oublier',
      fileDescription:
        'Artemis lit ce fichier dans les nouvelles conversations. Corrigez-le à votre guise.',
      content: 'Contenu',
      tooLong: (max: number) => `${max} caractères au maximum.`,
      saveFailed: 'Le fichier n’a pas pu être enregistré',
    },
    skills: {
      title: 'Compétences',
      description:
        'Instructions, scripts et ressources qu’Artemis utilise pour des tâches précises, chacun dans un dossier avec un fichier SKILL.md. Les compétences d’Anthropic lui permettent aussi de créer des fichiers Excel, PowerPoint, Word et PDF.',
      add: 'Ajouter une compétence',
      addHint:
        'Un .zip du dossier de la compétence, ou seulement son SKILL.md. Une compétence au même nom remplace l’existante.',
      loading: 'Chargement des compétences',
      loadFailed: 'Les compétences n’ont pas pu être chargées',
      empty: 'Vous n’avez encore aucune compétence',
      emptyDescription:
        'Ajoutez-en une pour montrer à Artemis comment vous voulez qu’une tâche soit faite.',
      off: 'Désactivée',
      turnOn: (name: string) => `Activer ${name}`,
      turnOff: (name: string) => `Désactiver ${name}`,
      remove: (name: string) => `Retirer ${name}`,
      tooLarge: (megabytes: number) => `Une compétence ne peut pas dépasser ${megabytes} Mo.`,
      full: (max: number) =>
        `Vous ne pouvez pas avoir plus de ${max} compétences : retirez-en une d’abord.`,
      uploadFailed: 'La compétence n’a pas pu être ajoutée',
      updateFailed: 'La compétence n’a pas pu être modifiée',
      removeFailed: 'La compétence n’a pas pu être retirée',
    },
    conversations: {
      title: 'Supprimer toutes les conversations',
      description:
        'Chaque conversation sera définitivement supprimée, avec ses fichiers et ce qu’Artemis en a retenu. Le chat principal repart vide.',
      open: 'Supprimer toutes les conversations',
      dialogTitle: 'Supprimer toutes les conversations ?',
      dialogDescription:
        'Votre chat principal et tous vos chats secondaires seront définitivement supprimés. Ceci est irréversible.',
      confirm: 'Tout supprimer',
      failed: 'Les conversations n’ont pas pu être supprimées',
    },
    forgetAll: {
      sectionTitle: 'Tout oublier',
      sectionDescription:
        'Artemis oublie tout ce qu’il retient de vous. Vos conversations restent.',
      open: 'Tout oublier',
      title: 'Tout oublier ?',
      description: 'Chaque fichier de la mémoire d’Artemis sur vous disparaît définitivement.',
      confirm: 'Tout oublier',
      failed: 'Artemis n’a pas pu tout oublier',
    },
    services: {
      title: 'Services',
      description:
        'Les services qu’Artemis utilise, pour tout le monde : seuls les administrateurs les voient et les configurent.',
      loadFailed: 'Les services n’ont pas pu être chargés',
      names: {
        melious: 'Melious',
        mistral: 'Mistral',
        brave: 'Brave Search',
        openai: 'OpenAI',
      },
      descriptions: {
        melious:
          'GLM 5.3 Flash répond, recherche sur le web, exécute du code et transcrit la voix. Artemis en a besoin pour fonctionner.',
        mistral:
          'Les modèles de Mistral peuvent répondre à la place de ceux de Melious, au choix des administrateurs.',
        brave:
          'La recherche d’images, pour qu’Artemis affiche des photos et des produits dans ses réponses. Jusqu’à trois clés sont utilisées à tour de rôle : l’erreur de crédit n’apparaît que lorsqu’elles sont toutes épuisées.',
        openai: 'Images dessinées et retouchées (GPT Image).',
      },
      removeDescriptions: {
        melious:
          'Artemis ne pourra plus répondre ni transcrire la voix tant que Melious n’aura pas été reconfiguré.',
        mistral: 'Artemis ne répondra plus avec les modèles de Mistral.',
        brave: 'Les réponses n’afficheront plus d’images ni de produits.',
        openai: 'Artemis ne pourra plus générer d’images.',
      },
      configured: 'Configuré',
      notConfigured: 'Non configuré',
      keyCount: (count: number, limit: number) => `${count} clé(s) sur ${limit} enregistrée(s)`,
      key: 'Clé',
      keyReplaced: 'Une nouvelle clé remplace celle enregistrée.',
      keyTooShort: (length: number) => `${length} caractères au minimum.`,
      saved: (name: string) => `${name} enregistré`,
      saveFailed: 'Le service n’a pas pu être enregistré',
      removeKey: (keyHint: string) => `Retirer la clé qui se termine par ${keyHint} ?`,
      removeAll: 'Retirer toutes les clés',
      keyRemoveFailed: 'La clé n’a pas pu être retirée',
      removeKeys: (count: number) =>
        count === 1 ? 'Sa clé sera retirée.' : `Les ${count} clés seront retirées.`,
      removeTitle: (name: string) => `Retirer ${name} ?`,
      removeFailed: 'Le service n’a pas pu être retiré',
    },
  },
};
