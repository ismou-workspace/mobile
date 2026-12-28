import { createContext, type ReactNode, useContext } from 'react';
import { colors, type TintName, tint } from './tokens';

/** A screen's app: its tint, or `none` for Ismou itself, which is ink. */
export type AppTintName = TintName | 'none';

const TintContext = createContext<AppTintName>('none');

/** Gives a screen its app's tint. */
export function AppTint({ name, children }: { name: AppTintName; children: ReactNode }) {
  return <TintContext.Provider value={name}>{children}</TintContext.Provider>;
}

/** The three values of the screen's tint; `none` draws in ink on mist. */
export function useTint(): { name: AppTintName; soft: string; base: string; ink: string } {
  const name = useContext(TintContext);
  if (name === 'none') return { name, soft: colors.mistDeep, base: colors.ink, ink: colors.ink };
  return { name, ...tint(name) };
}
