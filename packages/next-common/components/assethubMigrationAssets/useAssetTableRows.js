import { useMemo } from "react";
import { useIsomorphicLayoutEffect } from "react-use";
import { getAssetsWithBalances } from "next-common/services/assets/balances";
import { useAssetCount } from "./context/assetHubTabsProvider";

export default function useAssetTableRows({
  address,
  kind,
  metadata,
  metadataQuery,
  balances,
  transferableField,
}) {
  const [, setCount] = useAssetCount(address, kind);
  const { accounts } = balances;
  const assets = useMemo(
    () => getAssetsWithBalances(metadata, accounts, { transferableField }),
    [metadata, accounts, transferableField],
  );
  const failed = metadataQuery.failed || balances.failed;
  const loading =
    !failed && (metadataQuery.loading || (metadata?.length > 0 && !accounts));
  const count = failed || loading || !address ? undefined : assets.length;

  useIsomorphicLayoutEffect(() => {
    setCount(count);
    return () => setCount(undefined);
  }, [count, setCount]);

  return {
    assets,
    loading,
    retry: failed
      ? metadataQuery.failed
        ? metadataQuery.retry
        : balances.retry
      : null,
  };
}
