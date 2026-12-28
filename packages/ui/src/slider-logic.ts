import { clamp } from './clamp';

/** The step of a slider nearest `value`, held within its ends. */
export function snap(value: number, min: number, max: number, step: number): number {
  return clamp(min + Math.round((value - min) / step) * step, min, max);
}
