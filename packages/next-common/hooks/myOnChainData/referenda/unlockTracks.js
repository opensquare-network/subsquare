import { useSelector } from "react-redux";
import {
  myReferendaTrackLocksSelector,
  myReferendaVotingSelector,
  referendaLocksReadySelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { convictionVotingLockPeriodSelector } from "next-common/store/reducers/chainSlice";
import { shouldUnlockTrack } from "./utils/votingActions";
import { orderBy } from "lodash-es";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";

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
