import { useSelector } from "react-redux";
import { myReferendaVotingSelector } from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { convictionVotingLockPeriodSelector } from "next-common/store/reducers/chainSlice";
import BigNumber from "bignumber.js";
import getTrackRequiredLock from "./utils/getTrackRequiredLock";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";

export function useTotalReferendaLockRequired() {
  const votingArr = useSelector(myReferendaVotingSelector);
  const latestHeight = useAhmLatestHeight();
  const lockingPeriod = useSelector(convictionVotingLockPeriodSelector);
  if (lockingPeriod == null) return null;

  const trackLocks = votingArr.map((voting) =>
    getTrackRequiredLock(voting, latestHeight, lockingPeriod),
  );
  return BigNumber.max(...trackLocks, 0).toString();
}
