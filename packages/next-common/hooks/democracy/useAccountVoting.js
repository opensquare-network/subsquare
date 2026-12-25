import { useMemo, useReducer, useSyncExternalStore } from "react";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";

export default function useAccountVoting(api, address) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const store = useMemo(() => {
    if (!api || !address) return emptyStore;
    return createSubscriptionStore(
      api,
      `democracy:votingOf:${address}:${attempt}`,
      async (publish) => {
        // A rejected attempt can still call its listener before the user retries.
        let active = true;
        try {
          return await api.query.democracy.votingOf(address, (voting) => {
            if (active) publish(voting);
          });
        } catch (error) {
          active = false;
          throw error;
        }
      },
    );
  }, [api, address, attempt]);

  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return { snapshot, retry };
}
