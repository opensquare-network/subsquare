import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";

export default function useDelegatorList(
  list,
  api,
  address,
  delegations,
  trackId,
) {
  const source = address ? api : null;
  const snapshot = useSyncExternalStore(
    list.subscribe,
    () => list.getReader(source)?.snapshot,
    () => null,
  );
  const reader = list.getReader(source);

  useEffect(() => {
    if (!reader) return;
    reader.load();
    if (!reader.refresh) return;
    function onVisible() {
      if (document.visibilityState === "visible") reader.load();
    }
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [reader, address, trackId]);

  // VotingOf also emits on unrelated votes and unchanged best blocks.
  const totals = delegations && `${delegations.votes}:${delegations.capital}`;
  const previous = useRef();
  useEffect(() => {
    const last = previous.current;
    previous.current = { reader, address, trackId, totals };
    if (
      !reader?.refresh ||
      last?.reader !== reader ||
      last.address !== address ||
      last.trackId !== trackId ||
      !last.totals ||
      !totals ||
      last.totals === totals
    )
      return;
    // Several views can observe the same change before React rerenders them.
    if (list.getReader(api) === reader) list.clear(api);
  }, [reader, address, trackId, totals, list, api]);

  const result = useMemo(() => {
    if (!snapshot?.rows) return null;
    try {
      return { value: list.select(snapshot.rows, address, trackId) };
    } catch (error) {
      return { error };
    }
  }, [snapshot?.rows, list, address, trackId]);

  return {
    beenDelegatedList: result?.value ?? [],
    hasSnapshot: result?.value != null,
    isLoading: !!source && !result && !snapshot?.error,
    error: snapshot?.error ?? result?.error,
    refresh: reader?.refresh,
  };
}
