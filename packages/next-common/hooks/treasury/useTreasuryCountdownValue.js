import { useMemo, useSyncExternalStore } from "react";
import { useContextPapi } from "next-common/context/papi";
import { useTreasuryPapiPallet } from "next-common/context/treasury";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "../common/subscriptionStore";

export default function useTreasuryCountdownValue(storage) {
  const { api, blockHash, checkPallet } = useContextPapi();
  const pallet = useTreasuryPapiPallet();
  const supported = api && checkPallet(pallet, storage);

  const store = useMemo(() => {
    if (!api) return waitingStore;
    if (!supported) return emptyStore;
    const query = api.query?.[pallet]?.[storage];
    const method = blockHash ? "getValue" : "watchValue";
    if (typeof query?.[method] !== "function") return emptyStore;

    const key = `countdown:${pallet}:${storage}:${blockHash ?? "best"}`;
    return createSubscriptionStore(api, key, async (publish) => {
      // BlockPapi supplies its own hash and only supports one-shot reads.
      if (blockHash) {
        publish((await query.getValue()) ?? null);
        return;
      }

      const sub = query.watchValue({ at: "best" }).subscribe({
        next: ({ value }) => publish(value ?? null),
        error: () => publish(undefined),
      });
      return () => sub.unsubscribe();
    });
  }, [api, blockHash, pallet, storage, supported]);

  const { result } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  // An absent start uses the genesis offset. Pending and failed reads stay unknown.
  return store === emptyStore ? null : result;
}
