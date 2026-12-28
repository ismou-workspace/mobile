import { useToast } from './toast';

/** As the web's: something done at once shows a toast that takes it back. */
export function useUndoable(): { done: ReturnType<typeof useToast> } {
  return { done: useToast() };
}
