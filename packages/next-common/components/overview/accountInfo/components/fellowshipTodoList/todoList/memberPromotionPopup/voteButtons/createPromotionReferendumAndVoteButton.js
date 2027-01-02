import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import useTxSubmission from "next-common/components/common/tx/useTxSubmission";
import SignerPopupWrapper from "next-common/components/popupWithSigner/signerPopupWrapper";
import { useFellowshipProposalSubmissionTxFunc } from "next-common/hooks/fellowship/core/useFellowshipCoreMemberProposalSubmitTx";
import { newSuccessToast } from "next-common/store/reducers/toastSlice";
import { useActiveReferendaContext } from "next-common/context/activeReferenda";
import dynamicPopup from "next-common/lib/dynamic/popup";
import { useChain } from "next-common/context/chain";
import { getPromoteTrackNameFromRank } from "next-common/components/fellowship/core/members/actions/promote/popup";
import useMemberRank from "./useMemberRank";
import { useMyVotesChangedContext } from "../../../context/myVotesChanged";
import SecondaryButton from "next-common/lib/button/secondary";
import WatchOnlyTooltip from "next-common/components/watchOnly/tooltip";
import { useIsWatchOnly } from "next-common/context/connectedAccount";

const CreatePromotionReferendaAndVotePopup = dynamicPopup(() =>
  import("../../createPromotionReferendaAndVotePopup"),
);

function CreateReferendumAndVoteButtonImpl({
  who,
  voteAye,
  disabled,
  tooltip,
  children,
  ButtonComponent = SecondaryButton,
}) {
  const [showMaybeFastPromotePopup, setShowMaybeFastPromotePopup] =
    useState(false);
  const dispatch = useDispatch();
  const { rank: evidenceOwnerRank } = useMemberRank(who);
  const isWatchOnly = useIsWatchOnly();

  const chain = useChain();
  const trackName = getPromoteTrackNameFromRank(chain, evidenceOwnerRank + 1);

  const [enactment] = useState({ after: 100 });
  const { fetch: fetchActiveReferenda } = useActiveReferendaContext();
  const { triggerMyVotesChanged } = useMyVotesChangedContext();

  const { getTxFunc: getCreateAndVoteTxFunc, trackError } =
    useFellowshipProposalSubmissionTxFunc({
      rank: evidenceOwnerRank + 1,
      who,
      action: "promote",
      trackName,
      enactment,
      checkDecisionDeposit: true,
      checkVoteAye: true,
      voteAye,
    });

  const { doSubmit: doSubmitCreateAndVote } = useTxSubmission({
    getTxFunc: getCreateAndVoteTxFunc,
    onInBlock: () => {
      dispatch(newSuccessToast("Vote successfully"));
      fetchActiveReferenda();
      triggerMyVotesChanged();
    },
  });

  const createReferendaAndVote = useCallback(() => {
    if (evidenceOwnerRank < 3) {
      setShowMaybeFastPromotePopup(true);
      return;
    }
    doSubmitCreateAndVote();
  }, [evidenceOwnerRank, doSubmitCreateAndVote]);

  return (
    <>
      <WatchOnlyTooltip content={tooltip || trackError}>
        <ButtonComponent
          disabled={disabled || isWatchOnly || !!trackError}
          onClick={createReferendaAndVote}
        >
          {children}
        </ButtonComponent>
      </WatchOnlyTooltip>
      {showMaybeFastPromotePopup && (
        <CreatePromotionReferendaAndVotePopup
          who={who}
          voteAye={voteAye}
          onClose={() => setShowMaybeFastPromotePopup(false)}
        />
      )}
    </>
  );
}

export default function CreatePromotionReferendumAndVoteButton({
  children,
  ...props
}) {
  const ButtonComponent = props.ButtonComponent || SecondaryButton;
  return (
    <SignerPopupWrapper loadingContent={<ButtonComponent disabled={true} />}>
      <CreateReferendumAndVoteButtonImpl {...props}>
        {children}
      </CreateReferendumAndVoteButtonImpl>
    </SignerPopupWrapper>
  );
}
