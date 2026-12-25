import React, {
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { useDispatch } from "react-redux";
import { sortVotes } from "next-common/utils/democracy/votes/passed/common";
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

import { ReferendaVotesContext } from "./votesContext";
import {
  groupVotes,
  getNestedVotes,
  flattenGroups,
} from "next-common/utils/gov2/votes/derive";

const emptyState = {
  allVotes: null,
  loading: false,
  failed: false,
};

export function ReferendaVotesProvider({ children, referendumIndex }) {
  const finished = useReferendumVotingFinishHeight() != null;
  const graphql = !finished && hasReferendaVotesGraphQL();
  const dispatch = useDispatch();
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

      setState((current) => ({
        source,
        allVotes: current.source === source ? current.allVotes : null,
        loading: true,
        failed: false,
      }));
      dispatch(setLoading(true));

      const isCurrent = () =>
        requestRef.current === request && request.promise === promise;
      const promise = Promise.resolve()
        .then(() => isCurrent() && source.fetchVotes())
        .then((votes) => {
          if (!isCurrent()) return;

          const sortedVotes = sortVotes(votes);
          setState({
            source,
            allVotes: sortedVotes,
            loading: false,
            failed: false,
          });
          dispatch(setAllVotes(sortedVotes));
          dispatch(setLoading(false));
          return sortedVotes;
        })
        .catch(() => {
          if (!isCurrent()) return;

          request.promise = null;
          setState((current) => ({ ...current, loading: false, failed: true }));
          dispatch(votesLoadFailed());
        });

      request.promise = promise;
      return promise;
    },
    [dispatch, source],
  );

  useEffect(() => {
    if (source.referendumIndex == null) return;
    requestRef.current = { source, promise: null };
    load();
    return () => {
      requestRef.current = null;
      dispatch(clearVotes());
      dispatch(setLoading(false));
    };
  }, [dispatch, load, source]);

  const fetch = useCallback(() => load(), [load]);
  const update = useCallback(async () => {
    const request = requestRef.current;
    if (source.finished || request?.source !== source) {
      return;
    }

    const times = 10;
    const blockTime = getChainSettings(CHAIN).blockTime || defaultBlockTime;

    for (let i = 0; i < times; i++) {
      if (requestRef.current !== request) {
        return;
      }
      await load(true);
      if (i < times - 1) {
        await sleep(blockTime);
      }
    }
  }, [source, load]);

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
    () => ({ allVotes, loading, failed, fetch, update, ...groups }),
    [allVotes, loading, failed, fetch, update, groups],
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
