import { useMemo } from "react";
import { useSelector } from "react-redux";
import BigNumber from "bignumber.js";
import { maxTracksLockSelector } from "next-common/store/reducers/myOnChainData/referenda/selectors/classLocks";
import {
  myReferendaVotingSelector,
  referendaLocksReadySelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { convictionVotingLockPeriodSelector } from "next-common/store/reducers/chainSlice";
import getTrackRequiredLock from "../myOnChainData/referenda/utils/getTrackRequiredLock";
import getOnChainVoteLock from "../myOnChainData/referenda/utils/getOnChainVoteLock";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";

function getVotingLock({ isDelegating, balance, votes = [], prior }) {
  const locked = isDelegating
    ? balance
    : BigNumber.max(0, ...votes.map(({ vote }) => getOnChainVoteLock(vote)));
  return BigNumber.max(locked, prior.balance);
}

export function useTrackVoteBalance(voting = []) {
  const maxTracksLock = useSelector(maxTracksLockSelector);
  const height = useAhmLatestHeight();
  const period = useSelector(convictionVotingLockPeriodSelector);
  const lockedBalance = useMemo(
    () => BigNumber.max(maxTracksLock, ...voting.map(getVotingLock)),
    [maxTracksLock, voting],
  );
  if (period == null || height == null)
    return { lockedBalance, unlockBalance: null };
  const required = BigNumber.max(
    0,
    ...voting.map((track) => getTrackRequiredLock(track, height, period)),
  );
  return { lockedBalance, unlockBalance: lockedBalance.minus(required) };
}

export default function useVoteBalance() {
  const voting = useSelector(myReferendaVotingSelector);
  const ready = useSelector(referendaLocksReadySelector);
  const summary = useTrackVoteBalance(voting);
  return ready ? summary : { ...summary, unlockBalance: null };
}
