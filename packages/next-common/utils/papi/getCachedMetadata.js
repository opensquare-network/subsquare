const metadataCache = new WeakMap();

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
