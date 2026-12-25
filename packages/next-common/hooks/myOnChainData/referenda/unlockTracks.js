import { useSelector } from "react-redux";
import {
  myReferendaTrackLocksSelector,
  myReferendaVotingSelector,
  referendaLocksReadySelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { convictionVotingLockPeriodSelector } from "next-common/store/reducers/chainSlice";
import getTrackRequiredLock from "./utils/getTrackRequiredLock";
import BigNumber from "bignumber.js";
import { orderBy } from "lodash-es";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";

function shouldUnlockTrack(trackData, latestHeight, lockingPeriod) {
  const { trackLock, voting } = trackData;
  if (!voting) {
    return true;
  }

  const requiredLock = getTrackRequiredLock(
    voting,
    latestHeight,
    lockingPeriod,
  );
  return new BigNumber(trackLock).gt(requiredLock);
}

export function useUnlockTracks() {
  const trackLocks = useSelector(myReferendaTrackLocksSelector);
  const trackVotingArr = useSelector(myReferendaVotingSelector);
  const latestHeight = useAhmLatestHeight();
  const lockingPeriod = useSelector(convictionVotingLockPeriodSelector);
  const ready = useSelector(referendaLocksReadySelector);
  if (!ready || latestHeight == null || lockingPeriod == null) return [];

  const sorted = orderBy(trackLocks, ["trackId"]);
  const tracksData = sorted.map((trackLock) => {
    const { trackId, locked } = trackLock;
    const voting = trackVotingArr.find((voting) => voting.trackId === trackId);

    return {
      trackId,
      trackLock: locked,
      voting,
    };
  });

  return tracksData
    .filter((trackData) =>
      shouldUnlockTrack(trackData, latestHeight, lockingPeriod),
    )
    .map((trackData) => trackData.trackId);
}
