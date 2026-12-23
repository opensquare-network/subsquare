import { createClient } from "polkadot-api";
import { getWsProvider } from "polkadot-api/ws";
import { cacheMetadata } from "next-common/utils/papi/getCachedMetadata";
import {
  getMetadata as getCachedMetadata,
  setMetadata,
} from "next-common/utils/papiMetadataCache";
import {
  metadata as metadataCodec,
  unifyMetadata,
} from "@polkadot-api/substrate-bindings";

export function getPapi(endpoint, options = {}) {
  const { blockHash = null } = options;

  const wsProvider = getWsProvider(endpoint);
  const client = createClient(wsProvider, {
    getMetadata: getCachedMetadata,
    setMetadata,
    ...(blockHash && { at: blockHash }),
  });
  try {
    return { api: client.getUnsafeApi(), client };
  } catch (error) {
    client.destroy();
    throw error;
  }
}

export async function getPapiPallets(client, signal) {
  const metadataRaw = await client._request("state_getMetadata", [], signal);
  signal?.throwIfAborted();
  const metadata = unifyMetadata(metadataCodec.dec(metadataRaw));
  cacheMetadata(client, metadata);
  return metadata?.pallets ?? [];
}
