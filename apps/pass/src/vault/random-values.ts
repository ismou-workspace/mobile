import { getRandomValues } from 'expo-crypto';

/* Hermes has no `crypto.getRandomValues`, which the contracts' generator and field ids draw from. */
if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: {} });
if (!globalThis.crypto.getRandomValues) {
  Object.defineProperty(globalThis.crypto, 'getRandomValues', { value: getRandomValues });
}
