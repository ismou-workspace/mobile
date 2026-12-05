import { locale } from '@ismou-workspace/mobile-ui';

const en = {
  drive: 'Ismou Drive',
  account: 'Account',
  back: 'Back',
  empty: 'Nothing here yet',
  shared: 'Shared',
  search: 'Search the drive',
  add: 'Add',
  newFolder: 'New folder',
  upload: 'Upload a file',
  folderName: 'Folder name',
  rename: 'Rename',
  newName: 'New name',
  share: 'Share',
  trash: 'Move to trash',
  trashed: (name: string) => `“${name}” moved to the trash.`,
  open: 'Open',
  cancel: 'Cancel',
  create: 'Create',
  save: 'Save',
  uploading: (name: string) => `Uploading “${name}”…`,
  noApp: 'No app on this phone opens this file.',
  storageHint:
    'Your drive is also in the Files app and in every app that picks or saves a file: look for “Ismou Drive”.',
};

type Texts = typeof en;

const fr: Texts = {
  drive: 'Ismou Drive',
  account: 'Compte',
  back: 'Retour',
  empty: 'Rien ici pour l’instant',
  shared: 'Partagé',
  search: 'Rechercher dans le drive',
  add: 'Ajouter',
  newFolder: 'Nouveau dossier',
  upload: 'Importer un fichier',
  folderName: 'Nom du dossier',
  rename: 'Renommer',
  newName: 'Nouveau nom',
  share: 'Partager',
  trash: 'Mettre à la corbeille',
  trashed: (name: string) => `« ${name} » mis à la corbeille.`,
  open: 'Ouvrir',
  cancel: 'Annuler',
  create: 'Créer',
  save: 'Enregistrer',
  uploading: (name: string) => `Import de « ${name} »…`,
  noApp: 'Aucune application de ce téléphone n’ouvre ce fichier.',
  storageHint:
    'Votre drive est aussi dans l’application Fichiers et dans toute application qui choisit ou enregistre un fichier : cherchez « Ismou Drive ».',
};

export const texts: Texts = locale === 'fr' ? fr : en;
