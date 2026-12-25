import { useMemo, useSyncExternalStore } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useContextApi } from "next-common/context/api";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";
import {
  incMyReferendaVotesTrigger,
  myReferendaVotesTriggerSelector,
  classLocksStatusSelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import useSubClassLocks from "next-common/components/myvotes/referenda/useSubClassLocks";
import readVotingTracks from "next-common/components/myvotes/referenda/readVotingTracks";
import queryReferendumInfo from "next-common/components/myvotes/referenda/queryReferendumInfo";
import { useTrackVoteBalance } from "next-common/hooks/account/useVoteBalance";

async function readSummary(api, address) {
  const tracks = await readVotingTracks(api, address);
  const indexes = new Set(
    tracks.flatMap((track) => track.votes.map((v) => v.referendumIndex)),
  );
  const outcomes = await Promise.all(
    [...indexes].map((index) => queryReferendumInfo(api, index)),
  );
  const details = new Map(
    outcomes.map((info) => [info.referendumIndex, info.referendumInfo]),
  );
  return tracks.map((track) => ({
    ...track,
    votes: track.votes.map((vote) => ({
      ...vote,
      referendumInfo: details.get(vote.referendumIndex),
    })),
  }));
}

export default function useOverviewVoteBalance() {
  const api = useContextApi();
  const address = useRealAddress();
  const dispatch = useDispatch();
  const trigger = useSelector(myReferendaVotesTriggerSelector);
  useSubClassLocks();
  const locks = useSelector(classLocksStatusSelector);
  // Carousel copies share this lightweight read without publishing incomplete
  // vote rows into the full My Votes list.
  const store = useMemo(() => {
    if (!address || !api?.query?.convictionVoting) return emptyStore;
    return createSubscriptionStore(
      api,
      `overview:voting:${address}:${trigger}`,
      async (publish) => {
        publish(await readSummary(api, address));
      },
    );
  }, [api, address, trigger]);
  const { result, error } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  const { unlockBalance } = useTrackVoteBalance(result);
  return {
    unlockBalance: result && locks === "ready" ? unlockBalance : null,
    failed: !!error || locks === "error",
    retry: () => dispatch(incMyReferendaVotesTrigger()),
  };
}
