import { useMemo } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";

async function readAsset({ papi, assetId, address }) {
  const [account, meta] = await Promise.all([
    papi.query.Assets.Account.getValue(assetId, address),
    papi.query.Assets.Metadata.getValue(assetId),
  ]);
  return {
    balance: account?.balance?.toString() ?? 0,
    decimals: meta?.decimals ?? 0,
  };
}

export default function useQueryAssetHubAssets(assetId, address) {
  const papi = useAssetHubPapi();
  const source = useMemo(
    () =>
      papi && assetId != null && address ? { papi, assetId, address } : null,
    [papi, assetId, address],
  );
  const result = useTreasuryQuery(source, readAsset);
  if (!result) return { isLoading: true, balance: 0, decimals: 0 };
  return {
    isLoading: false,
    balance: result.value?.balance ?? null,
    decimals: result.value?.decimals ?? 0,
  };
}
