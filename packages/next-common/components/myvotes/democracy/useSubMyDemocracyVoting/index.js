import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useCallback } from "react";
import { useIsomorphicLayoutEffect } from "react-use";
import { useStore } from "react-redux";
import { setVotingResult } from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import normalizePrior from "../../utils/normalizePrior";
import getDelegatingVotesInfo from "./delegatingVotes";
import createVoteRead from "./getRichVotes";
import { useContextApi } from "next-common/context/api";

function getDirectVotesInfo(direct, votes) {
  return {
    isDirect: true,
    votes,
    delegations: {
      votes: direct.delegations.votes.toString(),
      capital: direct.delegations.capital.toString(),
    },
    prior: normalizePrior(direct.prior),
  };
}

// A store has one current voting account, even when several views read it.
const readers = new WeakMap();

async function unsubscribe(stop) {
  try {
    await stop?.();
  } catch (error) {
    console.error("Failed to unsubscribe from Democracy voting", error);
  }
}

async function subscribe(store, reader) {
  const { api, address } = reader;
  let active = true;
  const isCurrent = () => active && readers.get(store) === reader;
  let revision = 0;
  reader.retry = null;
  store.dispatch(setVotingResult({ status: "loading" }));

  function onVoting(voting) {
    if (!isCurrent()) return;
    const snapshot = ++revision;
    const read = createVoteRead(api, voting);
    const current = () => isCurrent() && snapshot === revision;
    async function load() {
      if (!current()) return;
      reader.retry = null;
      store.dispatch(
        setVotingResult({
          status: "loading",
          voting: store.getState().myDemocracyVoting.voting,
        }),
      );
      let result;
      try {
        const { votes, status } = await read();
        if (!current()) return;
        result = {
          status,
          voting: voting.isDirect
            ? getDirectVotesInfo(voting.asDirect, votes)
            : getDelegatingVotesInfo(voting.asDelegating, votes),
        };
      } catch {
        if (!current()) return;
        result = { status: "detailsFailed" };
      }
      if (result.status !== "ready") reader.retry = load;
      store.dispatch(setVotingResult(result));
    }
    return load();
  }

  try {
    const stop = await api.query.democracy.votingOf(address, onVoting);
    if (isCurrent()) reader.stop = stop;
    else unsubscribe(stop);
  } catch {
    if (!isCurrent()) return;
    active = false;
    reader.retry = () => subscribe(store, reader);
    store.dispatch(setVotingResult({ status: "subscriptionFailed" }));
  }
}

export default function useSubMyDemocracyVoting() {
  const address = useRealAddress();
  const api = useContextApi();
  const store = useStore();

  useIsomorphicLayoutEffect(() => {
    let reader = readers.get(store);
    if (!reader || reader.address !== address || reader.api !== api) {
      readers.delete(store);
      unsubscribe(reader?.stop);
      store.dispatch(setVotingResult({ status: "idle" }));
      if (!address || !api) return;

      reader = { address, api, count: 0 };
      readers.set(store, reader);
      subscribe(store, reader);
    }

    reader.count++;
    return () => {
      reader.count--;
      if (reader.count || readers.get(store) !== reader) return;
      readers.delete(store);
      unsubscribe(reader.stop);
      store.dispatch(setVotingResult({ status: "idle" }));
    };
  }, [api, address, store]);

  return useCallback(() => {
    const reader = readers.get(store);
    if (reader && reader.address === address && reader.api === api)
      return reader.retry?.();
  }, [store, address, api]);
}
