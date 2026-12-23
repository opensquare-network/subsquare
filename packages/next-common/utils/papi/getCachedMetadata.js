import { readSharedPreimage } from "next-common/hooks/preimages/preimageReader";
import { withRpcTimeout } from "next-common/services/chain/rpcTimeout";

const metadataCache = new WeakMap();

export function cacheMetadata(client, metadata) {
  metadataCache.set(client, metadata);
}

async function requestMetadata(client, signal) {
  const rpc = new AbortController();
  try {
    const pending = import("next-common/utils/callDecoder/decoder.mjs").then(
      ({ getMetadata }) => {
        rpc.signal.throwIfAborted();
        return getMetadata(client, rpc.signal);
      },
    );
    return await withRpcTimeout(pending, signal);
  } finally {
    rpc.abort();
  }
}

function waitForMetadata(read, signal) {
  if (!signal) return read.promise;
  // Another reader may keep the RPC alive after this one leaves.
  return new Promise((resolve, reject) => {
    function cancel() {
      read.release();
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
    read.promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", cancel));
  });
}

export async function getCachedMetadata(client, signal) {
  signal?.throwIfAborted();
  if (!client) return null;
  if (metadataCache.has(client)) return metadataCache.get(client);

  // Share one deadline across readers. Only a successful read may populate
  // the cache, and initialization may have supplied metadata in the meantime.
  const read = readSharedPreimage(client, "latest-metadata", (sharedSignal) =>
    requestMetadata(client, sharedSignal),
  );
  try {
    const metadata = await waitForMetadata(read, signal);
    signal?.throwIfAborted();
    if (metadataCache.has(client)) return metadataCache.get(client);
    if (metadata) cacheMetadata(client, metadata);
    return metadata;
  } finally {
    read.release();
  }
}
