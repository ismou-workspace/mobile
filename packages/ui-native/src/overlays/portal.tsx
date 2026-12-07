import {
  createContext,
  Fragment,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
} from 'react';
import { StyleSheet, View } from 'react-native';

type Update = (key: string, node: ReactNode | null) => void;

const PortalContext = createContext<Update | null>(null);

/**
 * Where sheets, dialogs and toasts are drawn: over the whole app, in its own view tree, so the
 * keyboard and gestures follow them as any screen (a native `Modal` is a window of its own).
 */
export function PortalHost({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<{ key: string; node: ReactNode }[]>([]);
  const update = useCallback<Update>((key, node) => {
    setEntries((current) => {
      if (node === null) return current.filter((entry) => entry.key !== key);
      if (!current.some((entry) => entry.key === key)) return [...current, { key, node }];
      return current.map((entry) => (entry.key === key ? { key, node } : entry));
    });
  }, []);
  return (
    <PortalContext.Provider value={update}>
      <View style={styles.host}>
        {children}
        {entries.map((entry) => (
          <Fragment key={entry.key}>{entry.node}</Fragment>
        ))}
      </View>
    </PortalContext.Provider>
  );
}

/** Draws its children in the `PortalHost`, over everything, for as long as it is mounted. */
export function Portal({ children }: { children: ReactNode }) {
  const key = useId();
  const update = useContext(PortalContext);
  useEffect(() => {
    update?.(key, children);
  }, [key, children, update]);
  useEffect(() => () => update?.(key, null), [key, update]);
  return null;
}

const styles = StyleSheet.create({
  host: { flex: 1 },
});
