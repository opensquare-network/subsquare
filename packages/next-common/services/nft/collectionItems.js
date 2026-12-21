const apiRequests = new WeakMap();

async function fetchCollectionItems(api, collectionId) {
  const entries = await api.query.Nfts.Item.getEntries(collectionId, {
    at: "best",
  });
  const items = entries
    .map(({ keyArgs, value }) => ({
      itemId: Number(keyArgs[1]),
      owner: value?.owner,
    }))
    .sort((a, b) => a.itemId - b.itemId);
  return {
    itemIds: items.map(({ itemId }) => itemId),
    itemOwners: Object.fromEntries(
      items.map(({ itemId, owner }) => [itemId, owner]),
    ),
  };
}

export function readCollectionItems(api, collectionId) {
  if (!apiRequests.has(api)) apiRequests.set(api, new Map());
  const requests = apiRequests.get(api);
  if (!requests.has(collectionId)) {
    const request = fetchCollectionItems(api, collectionId).catch((error) => {
      requests.delete(collectionId);
      throw error;
    });
    requests.set(collectionId, request);
  }
  return requests.get(collectionId);
}
