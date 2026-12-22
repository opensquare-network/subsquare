import { preImagesTriggerSelector } from "next-common/store/reducers/preImagesSlice";
import { useEffect, useMemo, useReducer, useState } from "react";
import { useSelector } from "react-redux";
import { useContextApi } from "next-common/context/api";
import { isValidPreimageHash } from "next-common/utils";
import { createCombinedHashes } from "./usePreimageHashesCommon";
import usePreimageNew from "./usePreimageNew";

const emptyHashes = [];

export function usePreimageHashesCommon(method) {
  const trigger = useSelector(preImagesTriggerSelector);
  const api = useContextApi();
  const storage = api?.query?.preimage?.[method];
  const entries = storage?.entries;
  const source = useMemo(
    () => ({ api, method, storage, entries }),
    [api, method, storage, entries],
  );
  const [attempt, retry] = useReducer((value) => value + 1, 0);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!source.entries) {
      return;
    }

    let cancelled = false;
    async function load() {
      try {
        const rows = await source.storage.entries();
        if (cancelled) {
          return;
        }
        const hashes = rows.map(([key, status]) => [
          key.args[0].toJSON(),
          status.toJSON(),
        ]);
        setResult({ source, trigger, attempt, hashes });
      } catch (error) {
        if (!cancelled) {
          setResult((previous) => ({
            source,
            trigger,
            attempt,
            hashes: previous?.source === source ? previous.hashes : undefined,
            error: error || new Error("Unable to load preimages"),
          }));
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [source, trigger, attempt]);

  // Keep known hashes available to the referendum form during a refresh.
  const current = result?.source === source ? result : null;
  const error =
    current?.trigger === trigger && current?.attempt === attempt
      ? current.error
      : null;
  return {
    hashes: current?.hashes ?? emptyHashes,
    loading: !api || Boolean(entries && !current?.hashes && !error),
    error,
    retry,
  };
}

export function useOldPreimageHashes() {
  return usePreimageHashesCommon("statusFor");
}

export function usePreimageHashes() {
  return usePreimageHashesCommon("requestStatusFor");
}

export function useCombinedPreimageHashesLegacy() {
  const oldStatus = useOldPreimageHashes();
  const newStatus = usePreimageHashes();

  return {
    hashes: useMemo(
      () => createCombinedHashes(oldStatus.hashes, newStatus.hashes),
      [oldStatus.hashes, newStatus.hashes],
    ),
    loading: oldStatus.loading || newStatus.loading,
    error: oldStatus.error || newStatus.error,
    retry() {
      if (oldStatus.error) oldStatus.retry();
      if (newStatus.error) newStatus.retry();
    },
  };
}

export function useCombinedPreimageHashes() {
  return useCombinedPreimageHashesLegacy();
}

export function usePreimageWithHash(hash) {
  const validHash = isValidPreimageHash(hash) ? hash : "";
  const [preimage, isLoaded, , error] = usePreimageNew(validHash);
  const loading = Boolean(validHash) && !isLoaded && !error;

  return [validHash ? preimage : undefined, loading];
}
