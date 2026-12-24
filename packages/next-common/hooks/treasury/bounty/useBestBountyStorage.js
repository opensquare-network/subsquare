import { useMemo, useSyncExternalStore } from "react";
import { useContextPapi } from "next-common/context/papi";
import usePapiStorageValue from "next-common/hooks/common/usePapiStorageValue";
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

function bountyKey(pallet, storage, args) {
  // Keep existing JSON keys and distinguish nested bigints from decimal strings.
  const bigintPositions = [];
  let position = 0;
  const key = JSON.stringify(["best", pallet, storage, ...args], (_, value) => {
    position++;
    if (typeof value !== "bigint") return value;
    bigintPositions.push(position);
    return value.toString();
  });
  return bigintPositions.length ? `${key}:${bigintPositions.join(",")}` : key;
}

export default function useBestBountyStorage(pallet, storage, ...args) {
  const { api, checkPallet, blockHash } = useContextPapi();
  const available =
    api &&
    !blockHash &&
    args.every((key) => key != null) &&
    checkPallet(pallet, storage);
  const { result } = usePapiStorageValue({
    api,
    pallet,
    storage,
    args,
    key: available ? bountyKey : null,
  });
  return result ?? null;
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
