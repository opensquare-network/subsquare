import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { backendApi } from "next-common/services/nextApi";
import { usePostResource } from "next-common/context/post";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import getReferendumVotes from "next-common/utils/democracy/votes";
import {
  deriveVotes,
  normalizeVotes,
} from "next-common/utils/democracy/votes/derive";

export default function useDemocracyVotes({
  api,
  index,
  finished,
  ongoing,
  indexedFinished,
}) {
  const blockTime = useSelector(blockTimeSelector);
  const { votesPath } = usePostResource().capabilities;
  const liveApi = finished ? null : api;
  const requestRefresh = useRef(null);

  // A new visit must hide the previous votes before effect cleanup. Finishing
  // the same referendum keeps its last chain snapshot until indexing catches up.
  const source = useMemo(() => ({ index, votesPath }), [index, votesPath]);
  const node = useMemo(() => ({ source, api }), [source, api]);
  const [indexed, setIndexed] = useState(null);
  const [live, setLive] = useState(null);

  useEffect(() => {
    if (source.index == null) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      let votes = null;
      try {
        const { result } = await backendApi.fetch(
          `${source.votesPath}/${source.index}/votes`,
          {},
          { signal },
        );
        if (!signal.aborted && Array.isArray(result))
          votes = normalizeVotes(result);
      } catch (error) {
        if (!signal.aborted) console.error(error);
      }
      if (signal.aborted) return;
      setIndexed((previous) => {
        const current = previous?.source === source ? previous.allVotes : null;
        return {
          source,
          allVotes: votes ?? current,
          indexedFinished,
          final: indexedFinished && !!votes,
        };
      });
    }
    load();
    return () => controller.abort();
  }, [source, indexedFinished]);

  useEffect(() => {
    if (index == null || !liveApi?.query?.democracy) return;
    let cancelled = false;
    let timer;
    let pending = false;
    let inFlight = false;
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
        const votes = await getReferendumVotes(liveApi, index);
        if (!cancelled && Array.isArray(votes)) setLive({ node, votes });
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
  }, [node, liveApi, index, blockTime]);

  useEffect(() => {
    requestRefresh.current?.();
  }, [node, liveApi, index, ongoing, blockTime]);

  const archive = indexed?.source === source ? indexed : null;
  const chainVotes = live?.node === node ? live.votes : null;
  // A live empty list is authoritative. Only a final archive supersedes it.
  const allVotes = archive?.final
    ? archive.allVotes
    : chainVotes ?? archive?.allVotes ?? null;
  const loading =
    index != null &&
    archive?.indexedFinished !== indexedFinished &&
    (indexedFinished || !chainVotes);
  const votes = useMemo(() => deriveVotes(allVotes), [allVotes]);
  return useMemo(() => ({ ...votes, loading }), [votes, loading]);
}
