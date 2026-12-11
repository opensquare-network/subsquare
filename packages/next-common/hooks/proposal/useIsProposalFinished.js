import { useDetailType } from "next-common/context/page";
import { useTimelineData } from "next-common/context/post";
import { useEffect, useState } from "react";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import useIsDemocracyVoteFinished from "next-common/context/post/democracy/referendum/isVoteFinished";
import useIsDemocracyProposalFinished from "next-common/hooks/democracy/proposal/useIsDemocracyProposalFinished";
import useIsDemocracyExternalFinished from "next-common/hooks/democracy/external/useIsDemocracyExternalFinished";
import useIsTreasuryProposalFinished from "next-common/hooks/treasury/proposal/useIsTreasuryProposalFinished";
import useIsTipFinished from "next-common/hooks/treasury/tip/useIsTipFinished";
import useIsBountyFinished from "next-common/hooks/treasury/bounty/useIsBountyFinished";
import useIsChildBountyFinished from "next-common/hooks/treasury/bounty/useIsChildBountyFinished";
import useIsTreasurySpendFinished from "next-common/hooks/treasury/spend/useIsTreasurySpendFinished";

export default function useIsProposalFinished() {
  const type = useDetailType();
  const timeline = useTimelineData();
  const [isFinished, setIsFinished] = useState(null);

  const isDemocracyReferendumVoteFinished = useIsDemocracyVoteFinished();
  const isDemocracyProposalFinished = useIsDemocracyProposalFinished();
  const isDemocracyExternalFinished = useIsDemocracyExternalFinished();
  const isTreasuryProposalFinished = useIsTreasuryProposalFinished();
  const isTipFinished = useIsTipFinished();
  const isBountyFinished = useIsBountyFinished();
  const isChildBountyFinished = useIsChildBountyFinished();
  const isTreasurySpendFinished = useIsTreasurySpendFinished();

  useEffect(() => {
    if (type === detailPageCategory.DEMOCRACY_REFERENDUM) {
      setIsFinished(isDemocracyReferendumVoteFinished);
    } else if (type === detailPageCategory.DEMOCRACY_PROPOSAL) {
      setIsFinished(isDemocracyProposalFinished);
    } else if (type === detailPageCategory.DEMOCRACY_EXTERNAL) {
      setIsFinished(isDemocracyExternalFinished);
    } else if (type === detailPageCategory.TREASURY_PROPOSAL) {
      setIsFinished(isTreasuryProposalFinished);
    } else if (type === detailPageCategory.TREASURY_SPEND) {
      setIsFinished(isTreasurySpendFinished);
    } else if (type === detailPageCategory.TREASURY_TIP) {
      setIsFinished(isTipFinished);
    } else if (type === detailPageCategory.TREASURY_BOUNTY) {
      setIsFinished(isBountyFinished);
    } else if (type === detailPageCategory.TREASURY_CHILD_BOUNTY) {
      setIsFinished(isChildBountyFinished);
    } else {
      // set false as default, so we will subscribe proposal post detail by default
      setIsFinished(false);
    }
  }, [
    type,
    timeline,
    isDemocracyReferendumVoteFinished,
    isDemocracyProposalFinished,
    isDemocracyExternalFinished,
    isTreasuryProposalFinished,
    isTreasurySpendFinished,
    isTipFinished,
    isBountyFinished,
    isChildBountyFinished,
  ]);

  return isFinished;
}
