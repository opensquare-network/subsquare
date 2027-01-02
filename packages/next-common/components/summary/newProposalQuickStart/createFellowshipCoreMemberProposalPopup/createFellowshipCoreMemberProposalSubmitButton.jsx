import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { useReferendumSubmitted } from "next-common/hooks/useReferendumSubmission";
import Tooltip from "next-common/components/tooltip";
import { useFellowshipProposalSubmissionTxFunc } from "next-common/hooks/fellowship/core/useFellowshipCoreMemberProposalSubmitTx";

export default function CreateFellowshipCoreMemberProposalSubmitButton({
  disabled,
  enactment,
  who,
  rank,
  action = "",
  trackName,
  checkDecisionDeposit = false,
  checkVoteAye = false,
}) {
  const onInBlock = useReferendumSubmitted();

  const buttonDisabled = disabled || !who || !rank;

  const { getTxFunc, trackError } = useFellowshipProposalSubmissionTxFunc({
    rank,
    who,
    action,
    trackName,
    enactment,
    checkDecisionDeposit,
    checkVoteAye,
  });

  return (
    <Tooltip content={trackError}>
      <TxSubmissionButton
        disabled={buttonDisabled || !!trackError}
        getTxFunc={getTxFunc}
        onInBlock={onInBlock}
      />
    </Tooltip>
  );
}
