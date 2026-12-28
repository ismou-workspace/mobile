import { useSyncExternalStore } from 'react';
import { Dialog } from './dialog';

export interface Confirmation {
  title: string;
  text?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** The confirming button warns: something is lost. */
  danger?: boolean;
  onConfirm: () => void;
}

let asked: { request: Confirmation; open: boolean } | null = null;
const listeners = new Set<() => void>();

function set(next: typeof asked): void {
  asked = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Asks before what can't be undone, in the dialog of `ConfirmHost`. */
export function confirm(request: Confirmation): void {
  set({ request, open: true });
}

/** Mounted once, at the root of the app. */
export function ConfirmHost() {
  const current = useSyncExternalStore(subscribe, () => asked);
  if (!current) return null;
  const { request, open } = current;
  const close = () => set({ request, open: false });
  return (
    <Dialog
      visible={open}
      onClose={close}
      title={request.title}
      text={request.text}
      actions={[
        { label: request.cancelLabel, variant: 'mist', onPress: close },
        {
          label: request.confirmLabel,
          variant: request.danger === false ? 'ink' : 'warn',
          onPress: () => {
            close();
            request.onConfirm();
          },
        },
      ]}
    />
  );
}
