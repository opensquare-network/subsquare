import { getAssetsWithBalances } from "next-common/services/assets/balances";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useMemo } from "react";
import { useAssetHubMetadata } from "../context/assetHubMetadataContext";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import useSubscribeMultiAccounts from "next-common/utils/hooks/useSubscribeMultiAccounts";

export default function useAssetsFromAssetHub() {
  const address = useRealAddress();
  const api = useAssetHubApi();
  const metadata = useAssetHubMetadata();
  const allMetadata = metadata.data;
  const multiAccountKey = useMemo(() => {
    if (!allMetadata || !address) return null;
    return allMetadata.map((item) => [item.assetId, address]);
  }, [allMetadata, address]);
  const {
    accounts: multiAccounts,
    failed,
    retry,
  } = useSubscribeMultiAccounts(
    api?.query?.assets?.account,
    multiAccountKey,
    api,
  );

  const assets = useMemo(() => {
    if (!allMetadata || !multiAccounts || !address) {
      return null;
    }

    return getAssetsWithBalances(allMetadata, multiAccounts, {
      frozenBalance: 0,
    });
  }, [allMetadata, multiAccounts, address]);
  return {
    assets,
    retry: address && metadata.failed ? metadata.retry : failed ? retry : null,
  };
}
