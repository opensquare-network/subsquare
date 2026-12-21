const apiRequests = new WeakMap();
const revisions = new Map();
const listeners = new Set();

// The signer and the list may use different clients for the same Asset Hub.
export function getOwnerRevision(chain, collectionId) {
  return revisions.get(`${chain}:${collectionId}`) ?? 0;
}

export function subscribeToTransfers(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function invalidateCollectionItems(chain, collectionId) {
  const revision = getOwnerRevision(chain, collectionId);
  revisions.set(`${chain}:${collectionId}`, revision + 1);
  listeners.forEach((notify) => notify());
}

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

export function readCollectionItems(api, collectionId, revision) {
  if (!apiRequests.has(api)) apiRequests.set(api, new Map());
  const requests = apiRequests.get(api);
  const cached = requests.get(collectionId);
  if (cached && cached.revision === revision) return cached.request;

  const request = fetchCollectionItems(api, collectionId).catch((error) => {
    if (requests.get(collectionId)?.request === request) {
      requests.delete(collectionId);
    }
    throw error;
  });
  requests.set(collectionId, { revision, request });
  return request;
}
