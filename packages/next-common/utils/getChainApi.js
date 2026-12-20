import getMetadata from "next-common/services/chain/apis/metadata";

/**
 * @param {string[]} endpoints
 * @param {object} [runtime] optional runtime API definitions to merge in, so
 * runtime calls stay decorated even if the cached metadata is stale
 * @param {AbortSignal} [signal] cancels initialization before an API is available
 */
export async function getChainApi(endpoints, runtime, signal) {
  const { WsProvider, ApiPromise } = await import("@polkadot/api");
  signal?.throwIfAborted();
  const provider = new WsProvider(endpoints, 1000);
  const close = () =>
    provider
      .disconnect()
      .catch((error) => console.warn("RPC disconnect failed", error));
  signal?.addEventListener("abort", close, { once: true });
  try {
    const { id, metadata } = await getMetadata(provider);
    signal?.throwIfAborted();
    const api = await ApiPromise.create({
      provider,
      metadata: { [id]: metadata },
      ...(signal ? { throwOnConnect: true } : {}),
      ...(runtime ? { runtime } : {}),
    });
    signal?.throwIfAborted();
    return api;
  } catch (error) {
    if (!signal?.aborted) await close();
    throw error;
  } finally {
    signal?.removeEventListener("abort", close);
  }
}

export async function getChainApiAt(api, blockHeightOrHash) {
  if (blockHeightOrHash == null || blockHeightOrHash === "") {
    return api;
  } else if (/^\d+$/.test(blockHeightOrHash)) {
    const blockHash = await api.rpc.chain.getBlockHash(blockHeightOrHash);
    return api.at(blockHash);
  } else {
    return api.at(blockHeightOrHash);
  }
}
