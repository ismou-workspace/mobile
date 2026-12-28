// The app's icons and splash, from the suite's drawing: `pnpm brand-assets`.
import { drawBrandAssets } from '../../../scripts/brand-assets.mjs';

drawBrandAssets('contacts', new URL('../assets/', import.meta.url));
