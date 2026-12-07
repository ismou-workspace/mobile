import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState, type ImageURISource } from 'react-native';
import { type ArtemisAccess, getArtemisAccess } from './client';

/**
 * How often the token pictures are drawn with is fetched again: well within its 10 minutes
 * (Android hands back the one it keeps until shortly before it expires).
 */
const RENEW_MS = 4 * 60 * 1000;

/** Why the device can't reach Artemis: the code the account module gave, and its reason. */
export type AccessFailure = { code: string; message: string };

type AccessState =
  | { status: 'loading' }
  | { status: 'ready'; access: ArtemisAccess }
  | { status: 'failed'; failure: AccessFailure };

type AccessContextValue = AccessState & { retry: () => void };

const AccessContext = createContext<AccessContextValue>({ status: 'loading', retry: () => {} });

/** Reaches Artemis for the device account, and keeps its token fresh for the pictures. */
export function ArtemisAccessProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AccessState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(async () => {
    try {
      const access = await getArtemisAccess();
      setState({ status: 'ready', access });
    } catch (error) {
      const { code, message } = error as { code?: string; message?: string };
      // A renewal that fails (offline a moment) keeps the token there was: requests renew it.
      setState((current) =>
        current.status === 'ready'
          ? current
          : {
              status: 'failed',
              failure: { code: code ?? 'FAILED', message: message ?? String(error) },
            },
      );
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), RENEW_MS);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void load();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [load, attempt]);

  const value = useMemo<AccessContextValue>(
    () => ({
      ...state,
      retry: () => {
        setState({ status: 'loading' });
        setAttempt((it) => it + 1);
      },
    }),
    [state],
  );
  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useArtemisAccess(): AccessContextValue {
  return useContext(AccessContext);
}

/**
 * A picture or a file of Artemis to draw (`Image`'s source): its address, with the token it
 * needs. `undefined` until Artemis is reached.
 */
export function useArtemisSource(path: string | undefined): ImageURISource | undefined {
  return useSourceOf()(path);
}

/** `useArtemisSource` for many: a picture's source by its path, `undefined` until Artemis is reached. */
export function useSourceOf(): (path: string | undefined) => ImageURISource | undefined {
  const state = useArtemisAccess();
  const access = state.status === 'ready' ? state.access : undefined;
  return useCallback(
    (path: string | undefined) =>
      access === undefined || path === undefined
        ? undefined
        : {
            uri: `${access.url}${path}`,
            headers: { Authorization: `Bearer ${access.token}` },
          },
    [access],
  );
}
