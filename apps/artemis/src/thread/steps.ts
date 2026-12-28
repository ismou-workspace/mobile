import { type ArtemisUIMessage, isToolPart, partTiming } from '@ismou-workspace/artemis-contracts';
import {
  describeToolStep,
  type ToolStepMessages,
  type TypePlural,
} from '@ismou-workspace/artemis-contracts/client';

export interface Step {
  key: string;
  title: string;
  code?: string | undefined;
  /** Seconds it took; `null` while it is under way, `undefined` when not timed. */
  seconds: number | null | undefined;
}

/** The steps of an answer: what it thought, then each tool it ran. */
export function stepsOf(
  message: ArtemisUIMessage,
  t: ToolStepMessages,
  plural: TypePlural,
  thought: string,
): Step[] {
  return message.parts.flatMap((part, index): Step[] => {
    if (part.type !== 'reasoning' && !isToolPart(part)) return [];
    const { startedAt, endedAt } = partTiming(part);
    const seconds =
      startedAt && endedAt
        ? (Date.parse(endedAt) - Date.parse(startedAt)) / 1000
        : startedAt
          ? null
          : undefined;
    const said = isToolPart(part) ? describeToolStep(part, t, plural) : { title: thought };
    return [{ key: String(index), seconds, ...said }];
  });
}
