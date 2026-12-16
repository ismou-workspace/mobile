import {
  AGENT_FORMS,
  type AgentColor,
  type AgentFormId,
  type AgentInput,
} from '@ismou-workspace/artemis-contracts';
import { AGENT_COLOR_HEX, Mascot } from '@ismou-workspace/mobile-ui';

/** The body a form is drawn with (its SVG path in the 0..100 box). */
export function formBody(form: AgentFormId): string {
  return AGENT_FORMS.find((entry) => entry.id === form)?.body ?? AGENT_FORMS[0].body;
}

export interface AgentMascotProps {
  /** The agent's look: its colour and form. */
  look: Pick<AgentInput, 'color' | 'form'> & { color: AgentColor };
  size: number;
  /** While its answer is written. */
  thinking?: boolean;
  /** Its name, for the people who can't see it. */
  label?: string;
}

/** An agent, drawn as its mascot: its form, in its colour. */
export function AgentMascot({ look, size, thinking = false, label }: AgentMascotProps) {
  return (
    <Mascot
      size={size}
      body={formBody(look.form)}
      color={AGENT_COLOR_HEX[look.color]}
      thinking={thinking}
      label={label}
    />
  );
}
