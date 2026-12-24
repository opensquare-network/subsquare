import { useMemo, useSyncExternalStore } from "react";
import { useContextPapi } from "next-common/context/papi";
import useDeepMemo from "next-common/hooks/useDeepMemo";
import {
  createSubscriptionStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";

function useValue(store) {
  const { result } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return result ?? null;
}

// Share a single best-block watch across actions for the same API and key.
export default function useBestBountyStorage(pallet, storage, ...keys) {
  const { api, checkPallet, blockHash } = useContextPapi();
  const args = useDeepMemo(() => keys, keys);
  const store = useMemo(() => {
    if (
      !api ||
      blockHash ||
      args.some((key) => key == null) ||
      !checkPallet(pallet, storage)
    ) {
      return waitingStore;
    }

    const key = JSON.stringify(["best", pallet, storage, ...args]);
    return createSubscriptionStore(api, key, (publish) => {
      const sub = api.query[pallet][storage]
        .watchValue(...args, { at: "best" })
        .subscribe({
          next: ({ value }) => publish(value),
          error: () => publish(null),
        });
      return () => sub.unsubscribe();
    });
  }, [api, blockHash, checkPallet, pallet, storage, args]);
  return useValue(store);
}

export function useMaxActiveChildBountyCount(pallet, bountyIndex) {
  const { api, checkPallet, blockHash } = useContextPapi();
  const store = useMemo(() => {
    if (!api || blockHash || bountyIndex == null || !checkPallet(pallet)) {
      return waitingStore;
    }
    return createSubscriptionStore(
      api,
      `${pallet}:MaxActiveChildBountyCount`,
      async (publish) => {
        publish(await api.constants[pallet].MaxActiveChildBountyCount());
      },
    );
  }, [api, blockHash, checkPallet, pallet, bountyIndex]);
  return useValue(store);
}
