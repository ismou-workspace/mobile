const SHAPES = ['event', 'message', 'person', 'file', 'note'] as const;

export type Suggested = (typeof SHAPES)[number] | 'web';

const MOST = 5;

/** The questions to suggest: one per shape of the things she reaches, then the web. */
export function suggestionsOf(shapes: readonly string[], web: boolean): Suggested[] {
  const found: Suggested[] = SHAPES.filter((shape) => shapes.includes(shape));
  if (web) found.push('web');
  return found.slice(0, MOST);
}
