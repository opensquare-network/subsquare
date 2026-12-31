import React, {
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { sortVotes } from "next-common/utils/democracy/votes/passed/common";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN, defaultBlockTime } from "next-common/utils/constants";
import { sleep } from "next-common/utils";
import { isEqual } from "lodash-es";
import { isSameAddress } from "next-common/utils/isSameAddress";
import { transformVotesData } from "next-common/utils/gov2/votes/transform";
import { expectVote } from "./voteRefresh";
import { hasReferendaVotesGraphQL } from "next-common/utils/env/referendaVotes";
import useReferendaVotesGraphQL from "next-common/hooks/useReferendaVotesGraphQL";
import useReferendaVotesBackend from "next-common/hooks/useReferendaVotesBackend";
import {
  groupVotes,
  getNestedVotes,
  flattenGroups,
} from "next-common/utils/gov2/votes/derive";
import { ReferendaVotesContext } from "./votesContext";

const emptyState = {
  allVotes: null,
  loading: false,
  failed: false,
};

export function ReferendaVotesProvider({ children, referendumIndex }) {
  const finished = useReferendumVotingFinishHeight() != null;
  const graphql = !finished && hasReferendaVotesGraphQL();
  const { fetchVotes: fetchGraphQLVotes } =
    useReferendaVotesGraphQL(referendumIndex);
  const { fetchVotes: fetchBackendVotes } =
    useReferendaVotesBackend(referendumIndex);
  const fetchVotes = graphql ? fetchGraphQLVotes : fetchBackendVotes;
  const source = useMemo(
    () => ({ referendumIndex, fetchVotes, finished }),
    [referendumIndex, fetchVotes, finished],
  );
  const requestRef = useRef(null);
  const [state, setState] = useState(emptyState);

  const load = useCallback(
    (force = false) => {
      const request = requestRef.current;
      if (request?.source !== source) {
        return Promise.resolve();
      }
      if (!force && request.promise) {
        return request.promise;
      }

      if (!request.rawVotes) {
        setState({ ...emptyState, source, loading: true });
      }

      const isCurrent = () =>
        requestRef.current === request && request.promise === promise;
      const promise = Promise.resolve()
        .then(() => isCurrent() && source.fetchVotes())
        .then((rawVotes) => {
          if (!isCurrent()) return;

          if (!isEqual(rawVotes, request.rawVotes)) {
            const allVotes = sortVotes(transformVotesData(rawVotes));
            request.rawVotes = rawVotes;
            setState({ source, allVotes, loading: false, failed: false });
          } else {
            setState((current) =>
              current.failed ? { ...current, failed: false } : current,
            );
          }
          return request.rawVotes;
        })
        .catch(() => {
          if (!isCurrent()) return;

          request.promise = null;
          setState((current) => ({ ...current, loading: false, failed: true }));
        });

      request.promise = promise;
      return promise;
    },
    [source],
  );

  useEffect(() => {
    if (source.referendumIndex == null) return;
    requestRef.current = { source, promise: null, pending: new Map() };
    load();
    return () => {
      requestRef.current = null;
    };
  }, [load, source]);

  const retry = useCallback(() => load(), [load]);
  const refreshAfterTransaction = useCallback(
    async (expected = {}) => {
      const request = requestRef.current;
      if (source.finished || request?.source !== source) {
        return;
      }

      // Share a single poller. A new transaction replaces only the expectation
      // for its account, and needs a read started after that transaction.
      const { pending } = request;
      const { account, vote } = expected;
      const key =
        [...pending.keys()].find((address) =>
          isSameAddress(address, account),
        ) ?? account;
      if (pending.has(key) && isEqual(pending.get(key).vote, vote)) return;

      const check = expectVote(expected, request.rawVotes);
      const running = pending.size > 0;
      pending.set(key, { vote, check, remaining: 10 });
      if (running) return;

      const blockTime = getChainSettings(CHAIN).blockTime || defaultBlockTime;

      while (requestRef.current === request && pending.size) {
        const attempts = [...pending];
        const votes = await load(true);
        if (requestRef.current !== request) return;

        for (const [address, attempt] of attempts) {
          if (pending.get(address) !== attempt) continue;
          attempt.remaining--;
          if (!attempt.remaining || (votes && attempt.check(votes))) {
            pending.delete(address);
          }
        }

        if (pending.size) await sleep(blockTime);
      }
    },
    [source, load],
  );

  const { allVotes, loading, failed } =
    state.source === source ? state : emptyState;
  const groups = useMemo(() => {
    const nestedVotes = getNestedVotes(allVotes);
    return {
      flatVotes: groupVotes(allVotes),
      nestedVotes,
      allNestedVotes: flattenGroups(nestedVotes),
    };
  }, [allVotes]);
  const value = useMemo(
    () => ({
      allVotes,
      loading,
      failed,
      retry,
      refreshAfterTransaction,
      ...groups,
    }),
    [allVotes, loading, failed, retry, refreshAfterTransaction, groups],
  );

  return (
    <ReferendaVotesContext.Provider value={value}>
      {children}
    </ReferendaVotesContext.Provider>
  );
}

export function useReferendaVotes() {
  const context = useContext(ReferendaVotesContext);
  if (!context) {
    throw new Error(
      "useReferendaVotes must be used within a ReferendaVotesProvider",
    );
  }
  return context;
}
