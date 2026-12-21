import { useEffect, useState } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import { readAllCollections } from "next-common/services/nft/collections";

export default function useAllNftCollections() {
  const api = useAssetHubPapi();
  const [collections, setCollections] = useState(null);

  useEffect(() => {
    if (!api) {
      return;
    }

    let cancelled = false;

    (async () => {
      const collectionData = await readAllCollections(api);

      if (!cancelled) {
        setCollections(collectionData);
      }
    })().catch((error) => {
      console.error("Failed to fetch all NFT collections", error);
      if (!cancelled) {
        setCollections([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [api]);

  const totalItems =
    collections?.reduce((result, collection) => {
      return result + (collection.itemCount ?? 0);
    }, 0) ?? 0;

  return {
    collections,
    isLoading: api ? collections === null : true,
    totalCollections: collections?.length ?? 0,
    totalItems,
  };
}
