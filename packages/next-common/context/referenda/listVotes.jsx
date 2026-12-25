import React, {
  createContext,
  useCallback,
  useContext,
  useReducer,
} from "react";
import { useContextApi } from "next-common/context/api";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import normalizeReferendaVote, {
  normalizeDelegatedVotes,
} from "next-common/components/myvotes/referenda/normalizeVote";

const ListVotesContext = createContext(null);

// A list can contain several referenda on the same delegated track. Start one
// query when its first mark mounts, and keep it only for this account snapshot.
function targetReader(api, trackId, delegating) {
  let pending;
  async function read() {
    const target = await api.query.convictionVoting.votingFor(
      delegating.target.toString(),
      trackId,
    );
    if (!target.isCasting) return new Map();
    const votes = normalizeDelegatedVotes(
      trackId,
      target.asCasting.votes,
      delegating.balance.toString(),
      delegating.conviction.toNumber(),
    );
    return new Map(
      votes.map(({ referendumIndex, vote }) => [referendumIndex, vote]),
    );
  }
  return () => {
    pending ??= read().catch((error) => {
      pending = null;
      throw error;
    });
    return pending;
  };
}

async function loadListVotes(api, address, signal) {
  const entries = await api.query.convictionVoting.votingFor.entries(address);
  if (signal.aborted) return;
  const tracks = new Map();
  // The unvoted filter counts the account's own votes, not its target's votes.
  const myVotedReferenda = new Set();
  for (const [key, voting] of entries) {
    const id = key.args[1].toNumber();
    if (voting.isDelegating) {
      tracks.set(id, {
        loadTarget: targetReader(api, id, voting.asDelegating),
      });
    } else if (voting.isCasting) {
      const { votes, delegations } = voting.asCasting;
      const direct = new Map();
      for (const [index, vote] of votes) {
        const referendumIndex = index.toNumber();
        direct.set(referendumIndex, normalizeReferendaVote(vote));
        myVotedReferenda.add(referendumIndex);
      }
      tracks.set(id, {
        direct,
        delegations: { votes: delegations.votes.toString() },
      });
    }
  }
  return { tracks, myVotedReferenda };
}

export function ReferendaListVotesProvider({ children }) {
  const api = useContextApi();
  const address = useRealAddress();
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const unavailable = !!api && !api.query?.convictionVoting;
  const load = useCallback(
    (signal) => loadListVotes(api, address, signal),
    // A retry needs a fresh read with the same account and node.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [api, address, attempt],
  );
  const query = useAsyncQuery(address && api && !unavailable ? load : null);
  const value = {
    ...query?.value,
    isLoading: !unavailable && !query,
    failed: unavailable || query?.failed,
    retry,
  };
  return (
    <ListVotesContext.Provider value={value}>
      {children}
    </ListVotesContext.Provider>
  );
}

export function useReferendaListVotes() {
  return useContext(ListVotesContext);
}
