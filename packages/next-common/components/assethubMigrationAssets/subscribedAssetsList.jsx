import AssetReadError from "./assetReadError";
import { useContextApi } from "next-common/context/api";
import { useMemo } from "react";
import useSortedAssetMetadata from "./useSortedAssetMetadata";
import useAllAssetMetadata from "./context/assetMetadata";
import useAssetTableRows from "./useAssetTableRows";
import DynamicAssetsTable from "./dynamicAssetsTable";
import useSubscribeMultiAccounts from "next-common/utils/hooks/useSubscribeMultiAccounts";

export default function SubscribedAssetsList({ address, columnsDef }) {
  const api = useContextApi();
  const metadataQuery = useAllAssetMetadata();
  const sortedMetadata = useSortedAssetMetadata(metadataQuery.data);
  const multiAccountKey = useMemo(() => {
    if (!sortedMetadata || !address) {
      return null;
    }

    return sortedMetadata.map((asset) => [asset.assetId, address]);
  }, [address, sortedMetadata]);
  const balances = useSubscribeMultiAccounts(
    api?.query?.assets?.account,
    multiAccountKey,
    api,
  );

  const { assets, loading, retry } = useAssetTableRows({
    metadata: sortedMetadata,
    address,
    kind: "assets",
    metadataQuery,
    balances,
    transferableField: "transferrable",
  });

  if (retry) return <AssetReadError retry={retry} />;
  return (
    <DynamicAssetsTable
      assets={assets}
      columnsDef={columnsDef}
      loading={loading}
    />
  );
}
