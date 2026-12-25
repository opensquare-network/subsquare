import { useSelector } from "react-redux";
import {
  myDemocracyVotingSelector,
  democracyDetailsReadySelector,
} from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import { democracyLockPeriodSelector } from "next-common/store/reducers/chainSlice";
import isVoteLockExpired from "next-common/store/reducers/myOnChainData/democracy/selectors/utils/isVoteLockExpired";
import useChainOrScanHeight from "next-common/hooks/height";

export default function useDemocracyVoteExpiredReferenda() {
  const ready = useSelector(democracyDetailsReadySelector);
  const voting = useSelector(myDemocracyVotingSelector);
  const latestHeight = useChainOrScanHeight();
  const lockingPeriod = useSelector(democracyLockPeriodSelector);

  if (!ready || !voting || lockingPeriod == null) {
    return [];
  }

  const { votes, isDelegating } = voting;
  if (isDelegating) {
    return [];
  }

  return votes.reduce((result, voteItem) => {
    const { referendumIndex, vote, referendumInfo } = voteItem;
    if (!referendumInfo) {
      // referendum is cancelled
      return [...result, referendumIndex];
    } else if (referendumInfo?.ongoing) {
      return result;
    } else if (referendumInfo && referendumInfo.finished) {
      const isExpired = isVoteLockExpired(
        vote,
        referendumInfo,
        latestHeight,
        lockingPeriod,
      );
      return isExpired ? [...result, referendumIndex] : result;
    } else {
      return result;
    }
  }, []);
}
