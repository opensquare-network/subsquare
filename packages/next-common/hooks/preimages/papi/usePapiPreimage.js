import { useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import {
  parsePapiHashOrBounded,
  resolveInlinePapiPreimage,
} from "../../usePreimageNewCommon";
import useSharedPreimageQuery from "../useSharedPreimageQuery";
import { readPreimage } from "./readPreimage";
import useRelayChainMetadata from "../useRelayChainMetadata";
import usePreimageRefresh from "./usePreimageRefresh";

export default function usePapiPreimage(hashOrBounded, storage) {
  const { api: papi, client, blockHash } = useContextPapi();
  const loadRelayMetadata = useRelayChainMetadata(!blockHash);
  const { proposalHash, inlineData } = useMemo(
    () => (hashOrBounded ? parsePapiHashOrBounded(hashOrBounded) : {}),
    [hashOrBounded],
  );
  const resource = papi && client ? client : null;
  const refresh = usePreimageRefresh(blockHash || inlineData ? null : resource);
  const source = inlineData ? "inline" : "chain";
  const head = blockHash || (inlineData ? "latest" : `best:${refresh}`);
  const cacheKey = proposalHash
    ? `papi:${storage}:${head}:${proposalHash}:${source}`
    : null;

  const { value, loading, error } = useSharedPreimageQuery(
    resource,
    cacheKey,
    (signal) => {
      if (inlineData) {
        return resolveInlinePapiPreimage(proposalHash, inlineData, {
          client,
          blockHash,
          loadRelayMetadata,
          signal,
        });
      }
      return readPreimage({
        proposalHash,
        papi,
        client,
        storage,
        blockHash,
        loadRelayMetadata,
        signal,
      });
    },
  );

  const isStatusLoaded = Boolean(resource) && !loading && !error;
  const isPreimageLoaded = isStatusLoaded && Boolean(value?.isCompleted);
  return [value ?? {}, isStatusLoaded, isPreimageLoaded, error];
}
