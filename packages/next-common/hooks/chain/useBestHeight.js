import { useMemo, useSyncExternalStore } from "react";
import {
  createSubscriptionStore,
  waitingStore,
} from "../common/subscriptionStore";

export default function useBestHeight(api) {
  const store = useMemo(() => {
    if (!api) return waitingStore;
    return createSubscriptionStore(api, "chain:subscribeNewHeads", (publish) =>
      api.rpc.chain.subscribeNewHeads((header) =>
        publish(header.number.toNumber()),
      ),
    );
  }, [api]);

  const { result } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return result ?? null;
}
