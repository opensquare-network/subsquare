import { useCallback, useEffect } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { readCollectionItems } from "next-common/services/nft/collectionItems";

const waiting = { itemIds: null, itemOwners: {} };
const empty = { itemIds: [], itemOwners: {} };

export default function useNftCollectionItems(collectionId, enabled) {
  const api = useAssetHubPapi();
  const load = useCallback(
    () => readCollectionItems(api, collectionId),
    [api, collectionId],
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
