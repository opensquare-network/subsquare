import { backendApi } from "next-common/services/nextApi";
import { useEffect, useState, useCallback } from "react";
import { sortVotes } from "next-common/utils/democracy/votes/passed/common";
import { useDispatch, useSelector } from "react-redux";
import {
  setAllVotes,
  setLoading,
  votesLoadFailed,
} from "next-common/store/reducers/referenda/votes";
import {
  allVotesSelector,
  votesLoadFailedSelector,
} from "next-common/store/reducers/referenda/votes/selectors";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import getChainSettings from "next-common/utils/consts/settings";
import { CHAIN, defaultBlockTime } from "next-common/utils/constants";
import { sleep } from "next-common/utils";
import { hasReferendaVotesGraphQL } from "next-common/utils/env/referendaVotes";
import useReferendaVotesGraphQL from "next-common/hooks/useReferendaVotesGraphQL";
import useReferendaVotesBackend from "next-common/hooks/useReferendaVotesBackend";

export function extractSplitVotes(vote = {}) {
  const {
    referendumIndex,
    account,
    ayeBalance,
    ayeVotes,
    nayBalance,
    nayVotes,
  } = vote;
  const common = {
    referendumIndex,
    account,
    isDelegating: false,
    isSplit: true,
    conviction: 0,
  };

  let result = [];
  if (BigInt(ayeBalance) > 0) {
    result.push({
      ...common,
      balance: ayeBalance,
      aye: true,
      votes: ayeVotes,
    });
  }
  if (BigInt(nayBalance) > 0) {
    result.push({
      ...common,
      balance: nayBalance,
      aye: false,
      votes: nayVotes,
    });
  }
  return result;
}

export function extractSplitAbstainVotes(vote = {}) {
  const {
    referendumIndex,
    account,
    ayeBalance,
    ayeVotes,
    nayBalance,
    nayVotes,
    abstainBalance,
    abstainVotes,
  } = vote;
  const common = {
    referendumIndex,
    account,
    isDelegating: false,
    isSplitAbstain: true,
  };

  const result = [
    {
      ...common,
      balance: abstainBalance,
      isAbstain: true,
      conviction: 0,
      votes: abstainVotes,
    },
  ];

  if (BigInt(ayeBalance) > 0) {
    result.push({
      ...common,
      balance: ayeBalance,
      aye: true,
      conviction: 0,
      votes: ayeVotes,
    });
  }
  if (BigInt(nayBalance) > 0) {
    result.push({
      ...common,
      balance: nayBalance,
      aye: false,
      conviction: 0,
      votes: nayVotes,
    });
  }

  return result;
}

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

export default function useVotesFromServer(referendumIndex) {
  const [votes, setVotes] = useState();
  const dispatch = useDispatch();
  const reduxVotes = useSelector(allVotesSelector);

  useEffect(() => {
    if (!reduxVotes) {
      backendApi
        .fetch(`gov2/referenda/${referendumIndex}/votes`)
        .then(({ result: votes }) => setVotes(votes));
    }
  }, [referendumIndex, reduxVotes]);

  useEffect(() => {
    if (!votes || reduxVotes) {
      return;
    }

    const allVotes = (votes || []).reduce((result, vote) => {
      if (vote.isSplit) {
        return [...result, ...extractSplitVotes(vote)];
      } else if (vote.isSplitAbstain) {
        return [...result, ...extractSplitAbstainVotes(vote)];
      }
      return [...result, vote];
    }, []);
    const filteredVotes = allVotes.filter(
      (vote) => BigInt(vote.votes) > 0 || BigInt(vote?.delegations?.votes) > 0,
    );
    dispatch(setAllVotes(sortVotes(filteredVotes)));
  }, [votes, reduxVotes, dispatch]);
}
