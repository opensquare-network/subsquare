import { useEffect, useCallback } from "react";
import { sortVotes } from "next-common/utils/democracy/votes/passed/common";
import { useDispatch, useSelector } from "react-redux";
import {
  setAllVotes,
  setLoading,
  votesLoadFailed,
} from "next-common/store/reducers/referenda/votes";
import { votesLoadFailedSelector } from "next-common/store/reducers/referenda/votes/selectors";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN, defaultBlockTime } from "next-common/utils/constants";
import { sleep } from "next-common/utils";
import { hasReferendaVotesGraphQL } from "next-common/utils/env/referendaVotes";
import useReferendaVotesGraphQL from "next-common/hooks/useReferendaVotesGraphQL";
import useReferendaVotesBackend from "next-common/hooks/useReferendaVotesBackend";

// Each Redux store has one current referendum. The sidebars and transaction
// popup share its request until the last subscriber leaves.
const voteRequests = new WeakMap();

function useVotesRequest(referendumIndex) {
  const finished = useReferendumVotingFinishHeight() != null;
  const graphql = !finished && hasReferendaVotesGraphQL();
  const key = `${CHAIN}:${referendumIndex}:${
    graphql ? "graphql" : "backend"
  }:${finished}`;
  const dispatch = useDispatch();

  const { fetchVotes: fetchGraphQLVotes } =
    useReferendaVotesGraphQL(referendumIndex);

  const { fetchVotes: fetchBackendVotes } =
    useReferendaVotesBackend(referendumIndex);

  const fetchVotes = graphql ? fetchGraphQLVotes : fetchBackendVotes;
  const getRequest = useCallback(() => {
    const request = voteRequests.get(dispatch);
    return request?.key === key ? request : null;
  }, [dispatch, key]);

  useEffect(() => {
    if (referendumIndex == null) return;
    const request = getRequest() || {
      key,
      dispatch,
      fetchVotes,
      subscribers: 0,
    };
    voteRequests.set(dispatch, request);
    request.subscribers++;

    return () => {
      request.subscribers--;
      if (!request.subscribers && getRequest() === request) {
        voteRequests.delete(dispatch);
        dispatch(setLoading(false));
        dispatch(setAllVotes(null));
      }
    };
  }, [dispatch, fetchVotes, getRequest, key, referendumIndex]);

  return { getRequest, finished };
}

function loadVotes(request, force = false) {
  if (!request) return Promise.resolve();
  if (!force && request.promise) return request.promise;

  const { dispatch, fetchVotes } = request;
  const isCurrent = () =>
    voteRequests.get(dispatch) === request && request.promise === promise;
  dispatch(setLoading(true));
  const promise = Promise.resolve()
    .then(() => isCurrent() && fetchVotes())
    .then((votes) => {
      if (!isCurrent()) return;
      dispatch(setAllVotes(sortVotes(votes)));
      dispatch(setLoading(false));
      return votes;
    })
    .catch(() => {
      if (!isCurrent()) return;
      request.promise = null;
      dispatch(votesLoadFailed());
    });
  request.promise = promise;
  return promise;
}

export function useFetchVotesFromServer(referendumIndex) {
  const { getRequest } = useVotesRequest(referendumIndex);
  const failed = useSelector(votesLoadFailedSelector);
  const fetch = useCallback(() => loadVotes(getRequest()), [getRequest]);
  return { fetch, failed };
}

export function useUpdateVotesFromServer(referendumIndex) {
  const { getRequest, finished } = useVotesRequest(referendumIndex);

  const update = useCallback(async () => {
    const request = getRequest();
    if (!request || finished) return;
    const times = 10;
    const blockTime =
      getChainSettings(process.env.NEXT_PUBLIC_CHAIN).blockTime ||
      defaultBlockTime;

    for (let i = 0; i < times; i++) {
      if (getRequest() !== request) return;
      await loadVotes(request, true);

      if (i < times - 1) {
        await sleep(blockTime);
      }
    }
  }, [getRequest, finished]);

  return { update };
}
