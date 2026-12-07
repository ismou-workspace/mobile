import type { Message } from '@ismou-workspace/artemis-contracts';
import { BranchPicker } from '@ismou-workspace/mobile-ui';

/** Which version of a message shows, and the way to the others: ‹ 2 / 3 ›. */
export function MessageVersions({
  message,
  disabled,
  onSelect,
}: {
  message: Message;
  disabled: boolean;
  onSelect: (messageId: string) => void;
}) {
  const versions = message.versionIds;
  const index = versions.indexOf(message.id);
  const go = (offset: number) => {
    const target = versions[index + offset];
    if (target) onSelect(target);
  };
  return (
    <BranchPicker
      index={index + 1}
      count={versions.length}
      disabled={disabled}
      onPrevious={() => go(-1)}
      onNext={() => go(1)}
    />
  );
}
