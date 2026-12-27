import { useSelector } from "react-redux";
import {
  myReferendaVotingSelector,
  referendaLocksReadySelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { convictionVotingLockPeriodSelector } from "next-common/store/reducers/chainSlice";
import { flatten } from "lodash-es";
import { orderBy } from "lodash-es";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";

import { getVoteExpiredReferendaByTrack } from "./utils/votingActions";

export function useVoteExpiredReferenda() {
  const votingArr = useSelector(myReferendaVotingSelector);
  const latestHeight = useAhmLatestHeight();
  const lockingPeriod = useSelector(convictionVotingLockPeriodSelector);
  const ready = useSelector(referendaLocksReadySelector);
  if (!ready || latestHeight == null || lockingPeriod == null) return [];

  const ordered = orderBy(votingArr, ["trackId"]);
  const referendaByTracks = ordered.map((voting) =>
    getVoteExpiredReferendaByTrack(voting, latestHeight, lockingPeriod),
  );
  return orderBy(flatten(referendaByTracks), ["referendumIndex"]);
}
