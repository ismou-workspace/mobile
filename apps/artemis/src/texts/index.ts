import { locale } from '@ismou-workspace/mobile-ui';
import { en } from './en';
import { fr } from './fr';

/** Artemis's texts in the device's language. */
export const texts = locale === 'fr' ? fr : en;
