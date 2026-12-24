import { useMemo, useSyncExternalStore } from "react";
import { useContextPapi } from "next-common/context/papi";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";

export default function useVotingFor(address, trackId) {
  const { api, blockHash, checkPallet } = useContextPapi();
  const available = checkPallet("ConvictionVoting", "VotingFor");
  const store = useMemo(() => {
    if (!api || !available || !address || trackId == null) return emptyStore;

    const key = `VotingFor:${blockHash || "best"}:${address}:${trackId}`;
    return createSubscriptionStore(api, key, async (publish) => {
      const storage = api.query.ConvictionVoting.VotingFor;
      if (blockHash) {
        // BlockPapi supplies the fixed hash and only supports reads.
        publish(await storage.getValue(address, trackId));
        return;
      }

      const sub = storage
        .watchValue(address, trackId, { at: "best" })
        .subscribe({
          next: ({ value }) => publish(value),
          error: () => publish(null),
        });
      return () => sub.unsubscribe();
    });
  }, [api, available, blockHash, address, trackId]);

  const { result } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return result ?? null;
}
