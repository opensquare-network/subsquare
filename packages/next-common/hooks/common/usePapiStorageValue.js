import { useMemo, useSyncExternalStore } from "react";
import useDeepMemo from "../useDeepMemo";
import { createSubscriptionStore, emptyStore } from "./subscriptionStore";

// Pass a key, a key builder for the memoized arguments, or null to skip.
// PAPI always receives the original arguments, including tuples and bigints.
export default function usePapiStorageValue({
  api,
  key,
  pallet,
  storage,
  args = [],
  blockHash,
  distinguishMissing = false,
}) {
  const params = useDeepMemo(() => args, args);
  const store = useMemo(() => {
    if (!api || key == null) return emptyStore;

    const subscriptionKey =
      typeof key === "function" ? key(pallet, storage, params) : key;
    return createSubscriptionStore(api, subscriptionKey, async (publish) => {
      const query = api.query[pallet][storage];
      const receive = (value) =>
        publish(distinguishMissing ? value ?? null : value);
      if (blockHash) {
        // BlockPapi appends the fixed hash itself.
        receive(await query.getValue(...params));
        return;
      }

      const sub = query.watchValue(...params, { at: "best" }).subscribe({
        next: ({ value }) => receive(value),
        error: () => publish(distinguishMissing ? undefined : null),
      });
      return () => sub.unsubscribe();
    });
  }, [api, key, pallet, storage, params, blockHash, distinguishMissing]);

  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    emptyStore.getSnapshot,
  );
}
