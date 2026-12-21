import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import {
  getOwnerRevision,
  readCollectionItems,
  subscribeToTransfers,
} from "next-common/services/nft/collectionItems";

const waiting = { itemIds: null, itemOwners: {} };
const empty = { itemIds: [], itemOwners: {} };

export default function useNftCollectionItems(collectionId, enabled) {
  const api = useAssetHubPapi();
  const chain = useAssetHubChain();
  const revision = useSyncExternalStore(
    subscribeToTransfers,
    () => getOwnerRevision(chain, collectionId),
    () => 0,
  );
  const load = useCallback(
    () => readCollectionItems(api, collectionId, revision),
    [api, collectionId, revision],
  );
  const result = useAsyncQuery(api && enabled ? load : null);

  useEffect(() => {
    if (result?.failed) {
      console.error(
        `Failed to fetch NFTs for collection ${collectionId}`,
        result.error,
      );
    }
  }, [collectionId, result]);

  if (!result) return waiting;
  return result.failed ? empty : result.value;
}
