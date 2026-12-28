/** What just happened, and how to take it back. */
export interface Toast {
  message: string;
  /** The real inverse call. Left out: it can't be undone. */
  undo?: () => unknown;
  /** Another thing to do about it, in place of Undo. */
  action?: { label: string; run: () => unknown };
  /** Milliseconds it stays, over 8 s with Undo and 4 s without. */
  duration?: number;
}

export function shownFor({ undo, action, duration }: Toast): number {
  return duration ?? (undo || action ? 8000 : 4000);
}
