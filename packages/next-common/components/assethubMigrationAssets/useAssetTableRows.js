import { useEffect, useMemo } from "react";
import { getAssetsWithBalances } from "next-common/services/assets/balances";
import { useTotalCounts } from "./context/assetHubTabsProvider";

export default function useAssetTableRows({
  metadata,
  metadataLoading,
  accounts,
  transferableField,
}) {
  const [, setTotalCount] = useTotalCounts();
  const assets = useMemo(
    () => getAssetsWithBalances(metadata, accounts, { transferableField }),
    [metadata, accounts, transferableField],
  );
  const loading = metadataLoading || (metadata?.length > 0 && !accounts);

  useEffect(() => {
    if (!loading) setTotalCount("assets", assets.length);
  }, [assets.length, loading, setTotalCount]);

  return { assets, loading };
}
