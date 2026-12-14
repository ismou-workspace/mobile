import { clamp } from './clamp';

/** `value` moved by `delta`, held within [min, max]. */
export function step(value: number, delta: number, min: number, max: number): number {
  return clamp(value + delta, min, max);
}
