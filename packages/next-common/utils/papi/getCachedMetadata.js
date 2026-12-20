const metadataCache = new WeakMap();

export function cacheMetadata(client, metadata) {
  metadataCache.set(client, Promise.resolve(metadata));
}

export async function getCachedMetadata(client) {
  if (!client) {
    return null;
  }
  let promise = metadataCache.get(client);
  if (!promise) {
    promise = import("next-common/utils/callDecoder/decoder.mjs")
      .then(({ getMetadata }) => getMetadata(client))
      .catch((err) => {
        metadataCache.delete(client);
        throw err;
      });
    metadataCache.set(client, promise);
  }
  return promise;
}
