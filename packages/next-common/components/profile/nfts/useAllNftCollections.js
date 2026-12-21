import { useCallback, useEffect } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { readAllCollections } from "next-common/services/nft/collections";

const empty = [];

export default function useAllNftCollections() {
  const api = useAssetHubPapi();
  const load = useCallback((signal) => readAllCollections(api, signal), [api]);
  const result = useAsyncQuery(api ? load : null);

  useEffect(() => {
    if (result?.failed)
      console.error("Failed to fetch all NFT collections", result.error);
  }, [result]);

  const collections = result?.failed ? empty : result?.value ?? null;
  return {
    collections,
    isLoading: !result,
    totalCollections: collections?.length ?? 0,
    totalItems: collections?.reduce((sum, row) => sum + row.itemCount, 0) ?? 0,
  };
}
