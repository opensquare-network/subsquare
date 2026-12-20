import { preImagesTriggerSelector } from "next-common/store/reducers/preImagesSlice";
import useCall from "next-common/utils/hooks/useCall";
import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useContextApi } from "next-common/context/api";
import { isValidPreimageHash } from "next-common/utils";
import { createCombinedHashes } from "./usePreimageHashesCommon";
import usePreimageNew from "./usePreimageNew";

export function usePreimageHashesCommon(method) {
  const trigger = useSelector(preImagesTriggerSelector);
  const api = useContextApi();

  const preimageHashesCall = api?.query?.preimage?.[method];

  const { value: allStatus } = useCall(preimageHashesCall?.entries, [], {
    trigger,
  });

  const hashes = useMemo(
    () =>
      (allStatus || []).map((item) => {
        const [
          {
            args: [hash],
          },
          status,
        ] = item;
        return [hash.toJSON(), status.toJSON()];
      }),
    [allStatus],
  );

  const loading = (preimageHashesCall !== undefined && !allStatus) || !api;

  return { hashes, loading };
}

export function useOldPreimageHashes() {
  return usePreimageHashesCommon("statusFor");
}

export function usePreimageHashes() {
  return usePreimageHashesCommon("requestStatusFor");
}

export function useCombinedPreimageHashesLegacy() {
  const { hashes: oldHashes, loading: oldLoading } = useOldPreimageHashes();
  const { hashes: newHashes, loading: newLoading } = usePreimageHashes();

  return {
    hashes: useMemo(
      () => createCombinedHashes(oldHashes, newHashes),
      [oldHashes, newHashes],
    ),
    loading: oldLoading || newLoading,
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
