import { useSharedMessages } from '@ismou-workspace/translations/react';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './text';
import { shownFor, type Toast } from './toast-logic';
import { colors, shadows } from './tokens';

export type { Toast } from './toast-logic';

/** The bar's room: its margin, its height, and the gap over it. */
const OVER_THE_BAR = 8 + 56 + 12;

const ToastContext = createContext<(toast: Toast) => void>(() => undefined);

/** One message at a time, above the bar. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<{ toast: Toast; id: number }>();
  const show = useCallback(
    (toast: Toast) => setCurrent((last) => ({ toast, id: (last?.id ?? 0) + 1 })),
    [],
  );
  const dismiss = useCallback(() => setCurrent(undefined), []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {current ? <Shown key={current.id} toast={current.toast} onDismiss={dismiss} /> : null}
    </ToastContext.Provider>
  );
}

/** Shows a toast: something done at once, or that failed. */
export function useToast(): (toast: Toast) => void {
  return useContext(ToastContext);
}

function Shown({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const t = useSharedMessages().common;
  const insets = useSafeAreaInsets();
  const action = toast.action ?? (toast.undo ? { label: t.undo, run: toast.undo } : undefined);
  useEffect(() => {
    const timer = setTimeout(onDismiss, shownFor(toast));
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);
  return (
    <KeyboardStickyView
      pointerEvents="box-none"
      offset={{ opened: insets.bottom }}
      style={[styles.place, { bottom: insets.bottom + OVER_THE_BAR }]}
    >
      <View
        style={[styles.toast, action ? styles.withUndo : null]}
        accessibilityLiveRegion="polite"
      >
        <Text style={styles.text}>{toast.message}</Text>
        {action ? (
          <Pressable
            onPress={() => {
              onDismiss();
              void action.run();
            }}
            accessibilityRole="button"
            hitSlop={6}
            style={styles.undo}
          >
            <Text style={styles.text}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </KeyboardStickyView>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 8, right: 8, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
    paddingVertical: 4,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: colors.ink,
    boxShadow: shadows.float,
  },
  withUndo: { paddingRight: 4 },
  text: { color: colors.white, flexShrink: 1, fontWeight: '500' },
  undo: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#ffffff26',
  },
});
