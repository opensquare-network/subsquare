import { useContextApi } from "next-common/context/api";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import useDeepMemo from "../useDeepMemo";
import { useChain } from "next-common/context/chain";
import { isNil } from "lodash-es";
import { subStorageRpc } from "./subStorageRpc";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "./subscriptionStore";

export function useStorageQuery(
  api,
  pallet,
  storage,
  params,
  { skip, callback, mode },
) {
  const chain = useChain();
  const normalized = Array.isArray(params) ? params : [params];
  const args = useDeepMemo(() => normalized, normalized);
  const store = useMemo(() => {
    if (skip || args.some(isNil)) return emptyStore;
    if (!api || isNil(pallet) || isNil(storage)) return waitingStore;
    const query = api.query?.[pallet]?.[storage];
    if (!query) return emptyStore;

    let storageKey;
    try {
      storageKey = query.key(...args);
    } catch (error) {
      const failed = { loading: false, result: undefined, error };
      return {
        getSnapshot: () => failed,
        subscribe() {
          console.error("Invalid storage key", pallet, storage, error);
          return () => {};
        },
      };
    }

    // api.at(hash) exposes block-bound queries without a live RPC interface.
    const source = api.rpc ? mode : "at";
    return createSubscriptionStore(
      api,
      `${chain}:${source}:${storageKey}`,
      async (publish) => {
        if (source === "at") {
          publish(await query(...args));
          return;
        }
        if (source === "rpc")
          return subStorageRpc(api, query, storageKey, publish);
        return query(...args, publish);
      },
    );
  }, [api, chain, pallet, storage, args, skip, mode]);

  const state = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  const { result } = state;
  useEffect(() => {
    if (result !== undefined) callback?.(result);
  }, [result, callback]);

  return skip ? emptyStore.getSnapshot() : state;
}

export default function useSubStorage(
  pallet,
  storage,
  params = [],
  options = {},
) {
  const contextApi = useContextApi();
  const { api = contextApi, skip, callback } = options;
  return useStorageQuery(api, pallet, storage, params, {
    skip,
    callback,
    mode: "rpc",
  });
}
