import TxSubmissionButton from "next-common/components/common/tx/txSubmissionButton";
import { useReferendumSubmitted } from "next-common/hooks/useReferendumSubmission";
import { useFellowshipCollectiveMembers } from "next-common/hooks/fellowship/core/useFellowshipCollectiveMembers";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { find } from "lodash-es";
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
  const { members = [] } = useFellowshipCollectiveMembers();
  const signerAccount = useSignerAccount();
  const realAddress = signerAccount?.realAddress;
  const me = find(members, { address: realAddress });

  const myRankOk = me && me.rank >= 3;

  const onInBlock = useReferendumSubmitted();

  const buttonDisabled = disabled || !myRankOk || !who || !rank;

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
    <Tooltip
      content={
        !myRankOk ? "Only available to the members with rank >= 3" : trackError
      }
    >
      <TxSubmissionButton
        disabled={buttonDisabled || !!trackError}
        getTxFunc={getTxFunc}
        onInBlock={onInBlock}
      />
    </Tooltip>
  );
}
