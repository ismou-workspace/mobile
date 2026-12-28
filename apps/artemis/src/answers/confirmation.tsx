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

/** A change Artemis is about to make, to agree to or not. */
export function Confirmation(props: ApprovalProps) {
  const t = useMessages().approval;
  const { approval } = props.wait;
  const { answer, pending, failed } = useAnswerApproval(props);
  const ready = useGuard();
  const words = approvalWords(approval, t);
  const off = pending || !ready;
  return (
    <ApprovalFrame
      approval={approval}
      outcome={props.outcome}
      failed={failed}
      heading={words.title(approval.title)}
    >
      <ApprovalRows rows={approval.rows} />
      <View style={approvalStyles.buttons}>
        <Button
          label={t.deny}
          size="tall"
          variant="mist"
          disabled={off}
          onPress={() => answer('deny')}
          style={approvalStyles.button}
        />
        <Button
          label={words.verb}
          size="tall"
          variant={approval.effect === 'destroy' ? 'warn' : 'ink'}
          disabled={off}
          onPress={() => answer('allow')}
          style={approvalStyles.button}
        />
      </View>
      {approval.canEdit ? <Link label={t.edit} center onPress={() => answer('edit')} /> : null}
      {approval.canAllowRest ? (
        <Link label={t.rest} center onPress={() => !off && answer('allow-rest')} />
      ) : null}
      {approval.canAlwaysAllow ? (
        <Link label={t.always(approval.toolName)} center onPress={() => !off && answer('always')} />
      ) : null}
    </ApprovalFrame>
  );
}
