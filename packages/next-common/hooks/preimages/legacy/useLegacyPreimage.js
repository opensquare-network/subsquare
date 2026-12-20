import { useMemo } from "react";
import { useContextApi } from "next-common/context/api";
import {
  isHashOnlyStorageKey,
  parseHashOrBounded,
  resolveInlinePreimage,
} from "../../usePreimageNewCommon";
import useSharedPreimageQuery from "../useSharedPreimageQuery";
import { throwIfAborted } from "../preimageReader";
import { readPreimage } from "./readPreimage";

export default function useLegacyPreimage(hashOrBounded, storage) {
  const api = useContextApi();
  const { proposalHash, inlineData } = useMemo(
    () => (api && hashOrBounded ? parseHashOrBounded(hashOrBounded, api) : {}),
    [api, hashOrBounded],
  );
  const source = inlineData ? "inline" : "chain";
  const cacheKey = proposalHash
    ? `legacy:${storage}:${proposalHash}:${source}`
    : null;

  const { value, loading, error } = useSharedPreimageQuery(
    api,
    cacheKey,
    (signal) => {
      throwIfAborted(signal);
      const hashOnly = isHashOnlyStorageKey(api);
      if (inlineData) {
        return resolveInlinePreimage(proposalHash, hashOnly, api, inlineData);
      }
      return readPreimage({ proposalHash, api, storage, hashOnly, signal });
    },
  );

  const isStatusLoaded = Boolean(api) && !loading && !error;
  const isPreimageLoaded = isStatusLoaded && Boolean(value?.isCompleted);
  return [value ?? {}, isStatusLoaded, isPreimageLoaded, error];
}
