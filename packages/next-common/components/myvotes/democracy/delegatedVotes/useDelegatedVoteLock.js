import { useSelector } from "react-redux";
import { democracyLockPeriodSelector } from "next-common/store/reducers/chainSlice";
import calcDemocracyDelegateVoteLock from "../calcDemocracyDelegateVoteLock";

export default function useDelegatedVoteLock(
  referendumInfo,
  delegatedVote,
  targetVote,
) {
  const period = useSelector(democracyLockPeriodSelector);
  if (period == null) return null;

  return calcDemocracyDelegateVoteLock(
    referendumInfo,
    period,
    delegatedVote,
    targetVote,
  );
}
