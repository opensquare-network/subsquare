import { readSharedPreimage, throwIfAborted } from "../preimageReader";
import { withRpcTimeout } from "next-common/services/chain/rpcTimeout";

// Retain at most one successful historical runtime per client, separate from
// its latest runtime. Concurrent consumers also share the in-flight read.
const lastBlock = new WeakMap();

export async function loadBlockMetadata(client, blockHash, signal) {
  throwIfAborted(signal);
  const cached = lastBlock.get(client);
  if (cached && cached.blockHash === blockHash) return cached.metadata;
  const read = readSharedPreimage(
    client,
    `metadata:${blockHash}`,
    async (sharedSignal) => {
      const { getBlockMetadata } = await import(
        "next-common/utils/callDecoder/decoder.mjs"
      );
      throwIfAborted(sharedSignal);
      const rpc = new AbortController();
      try {
        return await withRpcTimeout(
          getBlockMetadata(client, blockHash, rpc.signal),
          sharedSignal,
        );
      } finally {
        // Also release the pending RPC callback when the deadline wins.
        rpc.abort();
      }
    },
  );
  signal?.addEventListener("abort", read.release, { once: true });
  try {
    const metadata = await read.promise;
    throwIfAborted(signal);
    if (metadata) lastBlock.set(client, { blockHash, metadata });
    return metadata;
  } finally {
    signal?.removeEventListener("abort", read.release);
    read.release();
  }
}
