import { Button, Link } from '@ismou-workspace/mobile-ui';
import { View } from 'react-native';
import { useMessages } from '@/translations';
import {
  ApprovalFrame,
  type ApprovalProps,
  ApprovalRows,
  approvalStyles,
  useAnswerApproval,
} from './approval-frame';
import { approvalWords } from './approval-title';
import { useGuard } from './use-guard';

/** A message about to leave: who it goes to, what it says, then Send or Edit. */
export function Proposal(props: ApprovalProps) {
  const t = useMessages().approval;
  const { approval } = props.wait;
  const { answer, pending, failed } = useAnswerApproval(props);
  const ready = useGuard();
  const off = pending || !ready;
  return (
    <ApprovalFrame
      approval={approval}
      outcome={props.outcome}
      failed={failed}
      heading={approval.title}
    >
      <ApprovalRows rows={approval.rows} />
      <View style={approvalStyles.buttons}>
        <Button
          label={approval.canEdit ? t.edit : t.deny}
          size="tall"
          variant="mist"
          disabled={off}
          onPress={() => answer(approval.canEdit ? 'edit' : 'deny')}
          style={approvalStyles.button}
        />
        <Button
          label={approvalWords(approval, t).verb}
          size="tall"
          disabled={off}
          onPress={() => answer('allow')}
          style={approvalStyles.button}
        />
      </View>
      {approval.canEdit ? (
        <Link label={t.deny} center onPress={() => !off && answer('deny')} />
      ) : null}
    </ApprovalFrame>
  );
}
