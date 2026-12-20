import { useMemo } from "react";
import {
  metadata as metadataCodec,
  unifyMetadata,
} from "@polkadot-api/substrate-bindings";
import { useChainSettings } from "next-common/context/chain";

const METADATA_REQUEST_ID = 1;
const METADATA_TIMEOUT = 10 * 1000;
const MAX_CANDIDATES = 2;

const metadataPromises = new Map();

// Only the metadata is needed from the relay chain, so it is requested over a
// plain socket. A polkadot-api client would keep a chain head subscription
// open, and closing it right away makes it fail while it is still unfollowing
// the chain.
function requestMetadata(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    let timeout = null;
    let settled = false;

    const settle = (error, metadata) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);
      socket.close();

      if (error) {
        reject(error);
      } else {
        resolve(metadata);
      }
    };

    timeout = setTimeout(
      () => settle(new Error(`Requesting metadata from ${url} timed out`)),
      timeoutMs,
    );

    socket.onopen = () =>
      socket.send(
        JSON.stringify({
          jsonrpc: "2.0",
          id: METADATA_REQUEST_ID,
          method: "state_getMetadata",
          params: [],
        }),
      );

    socket.onmessage = (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch (error) {
        settle(error);
        return;
      }
      if (message.id !== METADATA_REQUEST_ID) {
        // Subscription notifications and other messages of the endpoint.
        return;
      }

      if (!message.result) {
        settle(new Error(message.error?.message || "No metadata in response"));
        return;
      }

      settle(null, message.result);
    };

    socket.onerror = () => settle(new Error(`Cannot connect to ${url}`));
    socket.onclose = () => settle(new Error(`Connection to ${url} closed`));
  });
}

async function fetchRelayChainMetadata(urls) {
  // Keep the total wait for this optional decoder within the original budget.
  for (const url of urls) {
    try {
      const raw = await requestMetadata(url, METADATA_TIMEOUT / urls.length);
      return unifyMetadata(metadataCodec.dec(raw));
    } catch (error) {
      console.warn("Failed to load relay chain metadata", error);
    }
  }
  return null;
}

// Preimages of a chain that migrated to the asset hub can be calls of either
// chain, so both metadata are needed to decode them. The relay chain metadata
// does not depend on the preimage. Only successful reads survive a remount.
export function getRelayChainMetadataPromise(endpoints) {
  const urls = [
    ...new Set(endpoints.map(({ url }) => url).filter(Boolean)),
  ].slice(0, MAX_CANDIDATES);
  if (!urls.length) return null;
  const key = JSON.stringify(urls);
  if (metadataPromises.has(key)) return metadataPromises.get(key);
  const promise = fetchRelayChainMetadata(urls).then((metadata) => {
    if (!metadata) metadataPromises.delete(key);
    return metadata;
  });
  metadataPromises.set(key, promise);
  return promise;
}

// The loader is stable for this chain. Opening a socket is deferred until a
// preimage fails to decode with the primary runtime.
export default function useRelayChainMetadata(enabled = true) {
  const { assethubMigration, relayChainEndpoints } = useChainSettings();
  const canFallback =
    enabled && assethubMigration?.migrated && relayChainEndpoints?.length;
  return useMemo(
    () =>
      canFallback
        ? () => getRelayChainMetadataPromise(relayChainEndpoints)
        : null,
    [canFallback, relayChainEndpoints],
  );
}
