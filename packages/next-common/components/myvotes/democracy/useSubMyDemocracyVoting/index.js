import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useIsomorphicLayoutEffect } from "react-use";
import { useStore } from "react-redux";
import { setMyDemocracyVoting } from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import normalizePrior from "../../utils/normalizePrior";
import getDelegatingVotesInfo from "./delegatingVotes";
import getDemocracyRichVotes from "./getRichVotes";
import { useContextApi } from "next-common/context/api";

async function getDirectVotesInfo(voting, api) {
  const direct = voting.asDirect;
  const richVotes = await getDemocracyRichVotes(api, voting);

  const delegations = {
    votes: direct.delegations.votes.toString(),
    capital: direct.delegations.capital.toString(),
  };

  return {
    isDirect: true,
    votes: richVotes,
    delegations,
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
  const isCurrent = () => readers.get(store) === reader;
  let revision = 0;

  async function onVoting(voting) {
    if (!isCurrent()) return;
    // Enriching an earlier snapshot may take longer than the next one.
    const snapshot = ++revision;
    try {
      const info = voting.isDirect
        ? await getDirectVotesInfo(voting, api)
        : await getDelegatingVotesInfo(voting, api);
      if (isCurrent() && snapshot === revision) {
        store.dispatch(setMyDemocracyVoting(info));
      }
    } catch (error) {
      if (isCurrent() && snapshot === revision) {
        console.error("Failed to load Democracy voting details", error);
      }
    }
  }

  try {
    const stop = await api.query.democracy.votingOf(address, onVoting);
    if (isCurrent()) reader.stop = stop;
    else unsubscribe(stop);
  } catch (error) {
    if (!isCurrent()) return;
    readers.delete(store);
    store.dispatch(setMyDemocracyVoting(null));
    console.error("Failed to subscribe to Democracy voting", error);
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
      store.dispatch(setMyDemocracyVoting(null));
      if (!address || !api?.query?.democracy?.votingOf) return;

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
      store.dispatch(setMyDemocracyVoting(null));
    };
  }, [api, address, store]);
}
