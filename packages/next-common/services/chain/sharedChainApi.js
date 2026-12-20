import { getChainApi } from "next-common/utils/getChainApi";
import { ASSET_HUB_OF } from "next-common/utils/consts/rpcChain";
import { getXcmPaymentApiRuntime } from "./apis/options";
import { withRpcTimeout } from "./rpcTimeout";
import { createConnectionPool } from "./connectionPool";

async function disconnect(api) {
  try {
    await api?.disconnect?.();
  } catch (error) {
    console.warn("Failed to close chain API", error);
  }
}

async function connect(urls, signal, target) {
  const runtime = Object.values(ASSET_HUB_OF).includes(target)
    ? getXcmPaymentApiRuntime()
    : undefined;
  let lastError;
  for (let index = 0; index < urls.length; index++) {
    signal.throwIfAborted();
    const attempt = new AbortController();
    // Rotate the first choice while retaining reconnect candidates for WsProvider.
    const candidates = [...urls.slice(index), ...urls.slice(0, index)];
    const pending = getChainApi(candidates, runtime, attempt.signal);
    try {
      return await withRpcTimeout(pending, signal);
    } catch (error) {
      attempt.abort();
      // A connection can complete just as its deadline or final release wins.
      pending.then(disconnect, () => {});
      lastError = error;
    }
  }
  throw lastError ?? new Error("No RPC endpoints configured");
}

export const { acquire: acquireChainApi, retain: retainChainApi } =
  createConnectionPool(connect, disconnect);
