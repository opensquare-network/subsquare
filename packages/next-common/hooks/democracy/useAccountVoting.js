import { useMemo, useSyncExternalStore } from "react";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";

export default function useAccountVoting(api, address) {
  const store = useMemo(() => {
    if (!api || !address) return emptyStore;
    return createSubscriptionStore(
      api,
      `democracy:votingOf:${address}`,
      (publish) => api.query.democracy.votingOf(address, publish),
    );
  }, [api, address]);

  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return { snapshot, retry: () => store.retry(snapshot) };
}
