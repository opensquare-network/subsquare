import { useEffect, useMemo, useReducer, useState } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import { useAssetHubChain } from "next-common/hooks/useAssetHubChain";
import { resolveMetadataName } from "next-common/utils/nft/metadata";
import { readAccountCollections } from "next-common/services/nft/collections";

/**
 * Storage shapes verified against Polkadot Asset Hub chain data (2026-09):
 *
 * Nfts.Account               NMap [account, collection(u32), item(u32)] -> () (items held)
 * Nfts.CollectionMetadataOf  map collection -> { deposit, data: Uint8Array }
 * Nfts.ItemMetadataOf        map (collection, item) -> { deposit, data: Uint8Array }
 *
 * `data` bytes carry an off-chain metadata URI (IPFS URI/CID or https URL).
 * An item id is a unique token, so the held balance of each item is always 1.
 */

const itemNamesCache = new Map();

const refreshListeners = new Set();

function getItemNamesCacheKey(collection) {
  return `${collection.collectionId}:${collection.itemIds.join(",")}`;
}

// Ask mounted lists to refetch, e.g. after an NFT transfer.
export function invalidateNftCollections(chain) {
  refreshListeners.forEach((listener) => listener(chain));
}

function useAccountRefresh(chain) {
  const [version, refresh] = useReducer((n) => n + 1, 0);
  useEffect(() => {
    function listener(target) {
      if (!target || target === chain) refresh();
    }
    refreshListeners.add(listener);
    return () => refreshListeners.delete(listener);
  }, [chain]);
  return version;
}

async function safeGetValues(query, ...args) {
  try {
    return await query.getValues(...args);
  } catch {
    return [];
  }
}

async function loadCollectionNames(api, grouped, signal, onName) {
  const metadata = await safeGetValues(
    api.query.Nfts.CollectionMetadataOf,
    grouped.map(({ collectionId }) => [collectionId]),
    { signal },
  );
  if (signal.aborted) return;

  await Promise.all(
    grouped.map(async (collection, index) => {
      const name = await resolveCollectionDisplayName(
        api,
        collection,
        metadata?.[index],
        signal,
      );
      if (!signal.aborted) onName(index, name);
    }),
  );
}

// Collection metadata may be unreachable (unpinned IPFS content); then fall back
// to the first item name when it looks like "<collection name> #<id>".
async function resolveCollectionDisplayName(api, collection, metadata, signal) {
  const name = await resolveMetadataName(metadata?.data);
  if (signal.aborted || name || !collection.itemIds.length) {
    return name;
  }

  const itemMetadatas = await safeGetValues(
    api.query.Nfts.ItemMetadataOf,
    [[collection.collectionId, collection.itemIds[0]]],
    { signal },
  );
  if (signal.aborted) return null;
  const itemName = await resolveMetadataName(itemMetadatas?.[0]?.data);
  const prefix = itemName?.replace(/\s*#\d+$/, "");
  return prefix && prefix !== itemName ? prefix : null;
}

// Item ids are already known from the account query; only names need loading.
// `onName` fires as each name resolves, the returned promise resolves with all of them.
export function fetchCollectionItemNames(api, collection, onName) {
  const { collectionId, itemIds } = collection;
  const cacheKey = getItemNamesCacheKey(collection);

  if (!itemNamesCache.has(cacheKey)) {
    const promise = (async () => {
      const metadatas = await safeGetValues(
        api.query.Nfts.ItemMetadataOf,
        itemIds.map((itemId) => [collectionId, itemId]),
      );

      const names = new Map();
      await Promise.all(
        itemIds.map(async (itemId, index) => {
          const name = await resolveMetadataName(metadatas?.[index]?.data);
          names.set(itemId, name);
          onName?.(itemId, name);
        }),
      );
      return names;
    })().catch(() => new Map());

    itemNamesCache.set(cacheKey, promise);
  }

  return itemNamesCache.get(cacheKey);
}

export default function useAccountNftCollections(address) {
  const api = useAssetHubPapi();
  const chain = useAssetHubChain();
  const refreshKey = useAccountRefresh(chain);
  // A transfer refresh keeps the current list visible. A new visit starts empty.
  const source = useMemo(
    () => ({ api, address, chain }),
    [api, address, chain],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    const { api, address } = source;
    if (!api || !address) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function load() {
      const grouped = await readAccountCollections(api, address, signal);
      if (signal.aborted) return;
      setResult({ source, collections: grouped });
      if (!grouped.length) return;

      await loadCollectionNames(api, grouped, signal, (index, name) => {
        setResult((previous) => {
          if (previous.source !== source) return previous;
          const collections = previous.collections.slice();
          collections[index] = { ...grouped[index], name };
          return { source, collections };
        });
      });
    }
    load().catch((error) => {
      if (!signal.aborted)
        console.error("Failed to fetch account NFT collections", error);
    });
    return () => controller.abort();
  }, [source, refreshKey]);

  const collections = result?.source === source ? result.collections : null;
  const isLoading = collections === null;
  const totalItems =
    collections?.reduce((result, item) => result + item.itemIds.length, 0) ?? 0;

  return { collections, isLoading, totalItems };
}
