import type { AttachableTypes } from '@ismou-workspace/artemis-contracts';

export type AttachableType = AttachableTypes['types'][number];

const SHAPE_ORDER = ['event', 'person', 'note', 'message', 'file'];

/** The types of the attach menu: those of a known shape in its order, then the others. */
export function byShape(types: readonly AttachableType[]) {
  const at = (type: AttachableType) => SHAPE_ORDER.indexOf(type.shape);
  return {
    shaped: types.filter((type) => at(type) >= 0).sort((a, b) => at(a) - at(b)),
    others: types.filter((type) => at(type) < 0),
  };
}
