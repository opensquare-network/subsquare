import { useMemo } from "react";
import { useChain } from "next-common/context/chain";
import { backendApi } from "next-common/services/nextApi";
import { useAsync } from "react-use";
import { isPolkadotChain, isKusamaChain } from "next-common/utils/chain";

function useIdentityApiUrl(address = "") {
  const chain = useChain();

  return useMemo(() => {
    if (
      !chain &&
      !address &&
      !isPolkadotChain(chain) &&
      !isKusamaChain(chain)
    ) {
      return null;
    }

    return `https://id2.statescan.io/${chain}/identity/${address}`;
  }, [chain, address]);
}

export default function useFetchIdentityInfo(address = "") {
  const identityApiUrl = useIdentityApiUrl(address);

  const { value, loading, error } = useAsync(async () => {
    if (!identityApiUrl) {
      return { subs: [], info: undefined };
    }

    const resp = await backendApi.fetch(identityApiUrl);
    if (resp?.error) {
      throw new Error(resp.error.message || "Failed to load identity info");
    }
    const { subs = [], info } = resp?.result || {};
    return { subs, info };
  }, [identityApiUrl]);

  return {
    data: error ? null : value,
    isLoading: loading,
    failed: !loading && !!error,
    error: loading ? null : error ?? null,
  };
}
