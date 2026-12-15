import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { backendApi } from "next-common/services/nextApi";
import { usePostResource } from "next-common/context/post";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import {
  clearVotes,
  setAllVotes,
  setIndexedVotes,
  setLoading,
} from "next-common/store/reducers/democracy/votes";
import getReferendumVotes from "next-common/utils/democracy/votes";
import getKintsugiReferendumVotes from "next-common/utils/democracy/votes/kintsugi";
import { sortVotes } from "next-common/utils/democracy/votes/passed/common";

function normalizeVotes(votes) {
  return sortVotes(
    votes.flatMap((vote) => {
      if (!vote.isSplit) return [vote];
      const common = {
        account: vote.account,
        isDelegating: false,
        isSplit: true,
        conviction: 0,
      };
      return [
        {
          ...common,
          balance: vote.ayeBalance,
          aye: true,
          votes: vote.ayeVotes,
        },
        {
          ...common,
          balance: vote.nayBalance,
          aye: false,
          votes: vote.nayVotes,
        },
      ];
    }),
  );
}

export default function useDemocracyVotes({
  api,
  index,
  finished,
  ongoing,
  kintsugi,
  indexedFinished,
}) {
  const dispatch = useDispatch();
  const blockTime = useSelector(blockTimeSelector);
  const { votesPath } = usePostResource().capabilities;
  const liveApi = finished ? null : api;
  const requestRefresh = useRef(null);

  useEffect(
    () => () => {
      dispatch(clearVotes());
    },
    [dispatch, index],
  );

  useEffect(() => {
    if (index == null) return;
    const controller = new AbortController();
    const { signal } = controller;
    dispatch(setLoading(true));
    backendApi
      .fetch(`${votesPath}/${index}/votes`, {}, { signal })
      .then(({ result }) => {
        if (signal.aborted) return;
        // The server is a fallback during voting. A late response must not
        // replace a newer chain snapshot. Reload it when voting ends.
        if (Array.isArray(result)) {
          const update = indexedFinished ? setAllVotes : setIndexedVotes;
          dispatch(update(normalizeVotes(result)));
        }
      })
      .catch((error) => {
        if (!signal.aborted) console.error(error);
      })
      .finally(() => {
        if (!signal.aborted) dispatch(setLoading(false));
      });
    return () => controller.abort();
  }, [dispatch, index, votesPath, indexedFinished]);

  useEffect(() => {
    if (index == null || !liveApi?.query?.democracy) return;
    let cancelled = false;
    let timer;
    let pending = false;
    let inFlight = false;
    const load = kintsugi ? getKintsugiReferendumVotes : getReferendumVotes;
    async function refresh() {
      if (cancelled) return;
      if (inFlight) {
        pending = true;
        return;
      }
      clearTimeout(timer);
      inFlight = true;
      pending = false;
      try {
        const votes = await load(liveApi, index);
        if (!cancelled && Array.isArray(votes)) dispatch(setAllVotes(votes));
      } catch (error) {
        if (!cancelled) console.error(error);
      }
      inFlight = false;
      // Multiple changes during a slow query need just one follow-up snapshot.
      if (!cancelled && pending) {
        timer = setTimeout(refresh, blockTime || 12000);
      }
    }
    requestRefresh.current = refresh;
    return () => {
      cancelled = true;
      clearTimeout(timer);
      requestRefresh.current = null;
    };
  }, [dispatch, liveApi, index, kintsugi, blockTime]);

  useEffect(() => {
    requestRefresh.current?.();
  }, [dispatch, liveApi, index, ongoing, kintsugi, blockTime]);
}
