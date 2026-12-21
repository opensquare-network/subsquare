function groupCollections(entries) {
  const byId = new Map();
  for (const {
    keyArgs: [, collection, item],
  } of entries) {
    const collectionId = Number(collection);
    if (!byId.has(collectionId)) byId.set(collectionId, []);
    byId.get(collectionId).push(Number(item));
  }

  // Little-endian storage keys don't yield numeric order. The first sorted
  // item also determines the collection's fallback name.
  return Array.from(byId, ([collectionId, itemIds]) => ({
    collectionId,
    itemIds: itemIds.sort((a, b) => a - b),
  })).sort((a, b) => a.collectionId - b.collectionId);
}

export async function readAccountCollections(api, address, signal) {
  let entries;
  try {
    entries = await api.query.Nfts.Account.getEntries(address, {
      at: "best",
      signal,
    });
  } catch {
    return [];
  }
  return signal.aborted ? [] : groupCollections(entries);
}

export async function readAllCollections(api, signal) {
  const entries = await api.query.Nfts.Collection.getEntries({
    at: "best",
    signal,
  });
  if (signal.aborted) return [];
  return entries
    .map(({ keyArgs, value }) => ({
      collectionId: Number(keyArgs[0]),
      owner: value?.owner?.toString(),
      itemCount: Number(value?.items ?? 0),
    }))
    .sort((a, b) => a.collectionId - b.collectionId);
}
