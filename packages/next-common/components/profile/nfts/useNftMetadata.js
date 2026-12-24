import { useMemo, useSyncExternalStore } from "react";
import { useAssetHubPapiConnection } from "next-common/hooks/chain/useAssetHubApi";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import {
  createSubscriptionStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";
import { clearNftNameCache } from "./nftNames";

const refreshListeners = new Set();

// The signer and the list may have different connections to the same hub.
export function invalidateNftCollections(chain) {
  refreshListeners.forEach((listener) => listener(chain));
}

function watchMetadata(api, client, chain, publish) {
  function refresh(target) {
    if (target && target !== chain) return;
    clearNftNameCache(api);
    publish({ api, chain });
  }

  let previousBest;
  const subscription = client?.bestBlocks$?.subscribe({
    next(blocks) {
      // PAPI lists the branch from best to finalized. The old tip can also
      // be the parent of a block that immediately reached finality.
      if (
        previousBest &&
        !blocks.some(({ hash }) => hash === previousBest) &&
        blocks.at(-1)?.parent !== previousBest
      ) {
        refresh();
      }
      previousBest = blocks[0]?.hash;
    },
    error: () => refresh(),
  });
  refreshListeners.add(refresh);
  // A reorg or transfer may have happened while nobody was listening.
  refresh();
  return () => {
    subscription?.unsubscribe();
    refreshListeners.delete(refresh);
  };
}

export default function useNftMetadata() {
  const { api, client } = useAssetHubPapiConnection();
  const chain = useAssetHubChain();
  const store = useMemo(() => {
    if (!api) return waitingStore;
    return createSubscriptionStore(api, `nfts:${chain}`, (publish) =>
      watchMetadata(api, client, chain, publish),
    );
  }, [api, chain, client]);
  const { result } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return result;
}
