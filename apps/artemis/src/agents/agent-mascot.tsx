import type { AgentColor, AgentInput } from '@ismou-workspace/artemis-contracts';
import { AGENT_COLOR_HEX, Mascot } from '@ismou-workspace/mobile-ui';

export interface AgentMascotProps {
  /** The agent's look: its colour and form. */
  look: Pick<AgentInput, 'color' | 'form'> & { color: AgentColor };
  size: number;
  /** While its answer is written. */
  thinking?: boolean;
  /** Its name, for the people who can't see it. */
  label?: string;
}

/** An agent, drawn as its mascot, in its colour. */
export function AgentMascot({ look, size, thinking = false, label }: AgentMascotProps) {
  return (
    <Mascot size={size} color={AGENT_COLOR_HEX[look.color]} thinking={thinking} label={label} />
  );
}
