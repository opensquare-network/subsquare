import { resolveMetadataName } from "next-common/utils/nft/metadata";

const apiCaches = new WeakMap();

export function clearNftNameCache(api) {
  // Late batches can only write to the old maps.
  apiCaches.delete(api);
}

function getCache(api, scope) {
  if (!apiCaches.has(api)) {
    apiCaches.set(api, new Map());
  }
  const caches = apiCaches.get(api);
  if (!caches.has(scope)) {
    caches.set(scope, { bytes: new Map(), pending: new Map() });
  }
  return caches.get(scope);
}

// Keep only chain bytes between visits. A null name can be a transient gateway
// failure, so share name promises only while they are in flight.
async function loadName(cache, id, batch, index) {
  try {
    if (batch) {
      const data = (await batch)?.[index]?.data;
      if (!data?.length) {
        return null;
      }
      cache.bytes.set(id, data);
    }
    return (await resolveMetadataName(cache.bytes.get(id))) ?? null;
  } catch {
    return null;
  }
}

function requestNames(cache, ids, readMetadata) {
  const { bytes, pending } = cache;
  const uniqueIds = [...new Set(ids)];
  const missing = [];

  function start(id, batch, index) {
    const request = loadName(cache, id, batch, index).finally(() =>
      pending.delete(id),
    );
    pending.set(id, request);
  }

  for (const id of uniqueIds) {
    if (pending.has(id)) {
      continue;
    }
    if (bytes.has(id)) {
      start(id);
    } else {
      missing.push(id);
    }
  }
  if (missing.length) {
    const batch = Promise.resolve().then(() => readMetadata(missing));
    missing.forEach((id, index) => start(id, batch, index));
  }
  return new Map(uniqueIds.map((id) => [id, pending.get(id)]));
}

export function requestCollectionNames(api, ids) {
  return requestNames(getCache(api, "collections:best"), ids, (missing) =>
    api.query.Nfts.CollectionMetadataOf.getValues(
      missing.map((id) => [id]),
      { at: "best" },
    ),
  );
}

export function requestItemNames(api, ids, collectionId) {
  return requestNames(getCache(api, collectionId), ids, (missing) =>
    api.query.Nfts.ItemMetadataOf.getValues(
      missing.map((id) => [collectionId, id]),
      { at: "best" },
    ),
  );
}
