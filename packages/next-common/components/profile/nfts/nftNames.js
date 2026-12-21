import { resolveMetadataName } from "next-common/utils/nft/metadata";

const itemNamesCache = new Map();

function getItemNamesCacheKey(collection) {
  return `${collection.collectionId}:${collection.itemIds.join(",")}`;
}

async function safeGetValues(query, keys) {
  try {
    return await query.getValues(keys);
  } catch {
    return [];
  }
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
