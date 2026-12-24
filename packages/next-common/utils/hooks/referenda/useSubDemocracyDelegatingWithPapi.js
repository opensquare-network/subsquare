import { useMemo, useSyncExternalStore } from "react";
import { useContextPapiApi } from "next-common/context/papi";
import {
  createSubscriptionStore,
  emptyStore,
} from "next-common/hooks/common/subscriptionStore";

export default function useSubDemocracyDelegatingWithPapi(address) {
  const papi = useContextPapiApi();
  const store = useMemo(() => {
    if (!papi || !address) return emptyStore;
    return createSubscriptionStore(
      papi,
      `Democracy.VotingOf:${address}`,
      async (publish) => {
        const storage = papi.query.Democracy.VotingOf;
        if (papi.blockHash) {
          publish(await storage.getValue(address));
          return;
        }
        const sub = storage.watchValue(address, { at: "best" }).subscribe({
          next: ({ value }) => publish(value),
          error: () => publish(null),
        });
        return () => sub.unsubscribe();
      },
    );
  }, [papi, address]);
  const { result, loading } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    emptyStore.getSnapshot,
  );
  return {
    delegating: result?.type === "Delegating" ? result.value : null,
    delegations: result?.value?.delegations,
    isLoading: loading,
  };
}
