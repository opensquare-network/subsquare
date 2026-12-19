import { createContext, useContext, useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import { metadata, unifyMetadata } from "@polkadot-api/substrate-bindings";

async function readPreimage(api, blockHash, hash, len, signal) {
  const storage = api.query.Preimage.PreimageFor;
  // BlockPapi appends its own options. Older runtimes use the hash alone.
  const read = (key) =>
    blockHash ? storage.getValue(key) : storage.getValue(key, { signal });
  try {
    const bytes = await read([hash, len]);
    if (bytes) return bytes;
  } catch {
    // Try the legacy key below.
  }
  if (!signal.aborted) return read(hash);
}

function createSchedulerCalls(api, client, blockHash) {
  const preimages = new Map();
  let metadataPromise;

  function getMetadata() {
    metadataPromise ??= client
      ._request("state_getMetadata", blockHash ? [blockHash] : [])
      .then((raw) => unifyMetadata(metadata.dec(raw)))
      .catch((error) => {
        metadataPromise = null;
        throw error;
      });
    return metadataPromise;
  }

  async function getPreimage(hash, len, signal) {
    const key = `${hash}:${len}`;
    let entry = preimages.get(key);
    if (!entry) {
      const controller = new AbortController();
      const promise = readPreimage(
        api,
        blockHash,
        hash,
        len,
        controller.signal,
      );
      entry = { controller, promise, readers: new Set() };
      preimages.set(key, entry);
    }

    // Closing the prompt must not cancel a row's pending read (or vice versa).
    entry.readers.add(signal);
    function release() {
      entry.readers.delete(signal);
      if (!entry.readers.size && preimages.get(key) === entry) {
        preimages.delete(key);
        entry.controller.abort();
      }
    }
    signal.addEventListener("abort", release);
    let bytes;
    try {
      bytes = await entry.promise;
      return bytes;
    } finally {
      signal.removeEventListener("abort", release);
      entry.readers.delete(signal);
      if (!bytes && preimages.get(key) === entry) preimages.delete(key);
    }
  }

  return { api, client, blockHash, getMetadata, getPreimage };
}

const SchedulerCallsContext = createContext(null);

// The table shares one reader per visit. Standalone spend prompts get their own.
export default function useSchedulerCalls() {
  const shared = useContext(SchedulerCallsContext);
  const { api, client, blockHash } = useContextPapi();
  return useMemo(() => {
    if (!api || !client) return null;
    if (
      shared?.api === api &&
      shared.client === client &&
      shared.blockHash === blockHash
    )
      return shared;
    return createSchedulerCalls(api, client, blockHash);
  }, [shared, api, client, blockHash]);
}

export function SchedulerCallsProvider({ children }) {
  const calls = useSchedulerCalls();
  return (
    <SchedulerCallsContext.Provider value={calls}>
      {children}
    </SchedulerCallsContext.Provider>
  );
}
