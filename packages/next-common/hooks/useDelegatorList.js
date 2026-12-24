import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import useAsyncQuery from "./useAsyncQuery";

export default function useDelegatorList(
  list,
  api,
  address,
  delegations,
  trackId,
) {
  const read = useSyncExternalStore(
    list.subscribe,
    () => list.getReader(api),
    () => null,
  );
  const load = useCallback(
    () => read(address, trackId),
    [read, address, trackId],
  );
  const result = useAsyncQuery(read && address ? load : null);
  const refresh = useCallback(() => {
    if (api) list.clear(api);
  }, [api, list]);

  // VotingOf also emits on unrelated votes and unchanged best blocks.
  const totals = delegations && `${delegations.votes}:${delegations.capital}`;
  const previous = useRef();
  useEffect(() => {
    const last = previous.current;
    previous.current = { load, totals };
    if (
      last?.load !== load ||
      !last.totals ||
      !totals ||
      last.totals === totals
    )
      return;
    // Several views can observe the same change before React rerenders them.
    if (list.getReader(api) === read) refresh();
  }, [load, totals, refresh, list, api, read]);

  return {
    beenDelegatedList: result?.value ?? [],
    isLoading: !!api && !!address && !result,
    error: result?.error,
    refresh,
  };
}
