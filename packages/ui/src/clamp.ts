/** `value` held within [min, max]; NaN counts as `min`. */
export function clamp(value: number, min: number, max: number): number {
  if (min > max) throw new RangeError(`clamp: min (${min}) is above max (${max})`);
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}
