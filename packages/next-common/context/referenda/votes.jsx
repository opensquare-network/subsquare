import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
} from "react";
import { useDispatch } from "react-redux";
import { sortVotes } from "next-common/utils/democracy/votes/passed/common";
import { usePost } from "next-common/context/post";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN, defaultBlockTime } from "next-common/utils/constants";
import { sleep } from "next-common/utils";
import { hasReferendaVotesGraphQL } from "next-common/utils/env/referendaVotes";
import useReferendaVotesGraphQL from "next-common/hooks/useReferendaVotesGraphQL";
import useReferendaVotesBackend from "next-common/hooks/useReferendaVotesBackend";
import {
  clearVotes,
  setAllVotes,
  setLoading,
  votesLoadFailed,
} from "next-common/store/reducers/referenda/votes";

const ReferendaVotesContext = createContext(null);

const emptyState = {
  allVotes: null,
  loading: false,
  failed: false,
};

export function ReferendaVotesProvider({
  children,
  referendumIndex: forcedIndex,
}) {
  const post = usePost();
  const referendumIndex = forcedIndex ?? post?.referendumIndex;
  const finished = useReferendumVotingFinishHeight() != null;
  const graphql = !finished && hasReferendaVotesGraphQL();
  const dispatch = useDispatch();
  const { fetchVotes: fetchGraphQLVotes } =
    useReferendaVotesGraphQL(referendumIndex);
  const { fetchVotes: fetchBackendVotes } =
    useReferendaVotesBackend(referendumIndex);
  const fetchVotes = graphql ? fetchGraphQLVotes : fetchBackendVotes;
  const key = `${CHAIN}:${referendumIndex}:${
    graphql ? "graphql" : "backend"
  }:${finished}`;
  const request = useMemo(
    () => ({ key, fetchVotes, promise: null }),
    [fetchVotes, key],
  );
  const requestRef = useRef(null);
  requestRef.current = request;
  const [state, setState] = useState(emptyState);

  useLayoutEffect(() => {
    setState(emptyState);
    dispatch(clearVotes());
    dispatch(setLoading(false));

    return () => {
      if (requestRef.current === request) {
        requestRef.current = null;
        dispatch(clearVotes());
        dispatch(setLoading(false));
      }
    };
  }, [dispatch, request]);

  const load = useCallback(
    (force = false) => {
      const request = requestRef.current;
      if (!request || request.key !== key || referendumIndex == null) {
        return Promise.resolve();
      }
      if (!force && request.promise) {
        return request.promise;
      }

      setState((current) => ({ ...current, loading: true, failed: false }));
      dispatch(setLoading(true));

      const promise = Promise.resolve()
        .then(() => request.fetchVotes())
        .then((votes) => {
          if (requestRef.current !== request || request.promise !== promise) {
            return;
          }

          const sortedVotes = sortVotes(votes);
          setState({ allVotes: sortedVotes, loading: false, failed: false });
          dispatch(setAllVotes(sortedVotes));
          dispatch(setLoading(false));
          return sortedVotes;
        })
        .catch((error) => {
          if (requestRef.current !== request || request.promise !== promise) {
            return;
          }

          request.promise = null;
          setState((current) => ({ ...current, loading: false, failed: true }));
          dispatch(votesLoadFailed());
          return error;
        });

      request.promise = promise;
      return promise;
    },
    [dispatch, key, referendumIndex],
  );

  const fetch = useCallback(() => load(), [load]);
  const update = useCallback(async () => {
    if (finished) {
      return;
    }

    const request = requestRef.current;
    if (!request || request.key !== key) {
      return;
    }

    const times = 10;
    const blockTime =
      getChainSettings(process.env.NEXT_PUBLIC_CHAIN).blockTime ||
      defaultBlockTime;

    for (let i = 0; i < times; i++) {
      if (requestRef.current !== request) {
        return;
      }
      await load(true);
      if (i < times - 1) {
        await sleep(blockTime);
      }
    }
  }, [finished, key, load]);

  const value = useMemo(
    () => ({ ...state, fetch, update }),
    [fetch, state, update],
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
