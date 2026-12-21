import { useContextApi } from "next-common/context/api";
import { useMemo } from "react";
import useSortedAssetMetadata from "./useSortedAssetMetadata";
import useAllAssetMetadata from "./context/assetMetadata";
import useAssetTableRows from "./useAssetTableRows";
import DynamicAssetsTable from "./dynamicAssetsTable";
import useSubscribeMultiAccounts from "next-common/utils/hooks/useSubscribeMultiAccounts";

export default function SubscribedAssetsList({ address, columnsDef }) {
  const api = useContextApi();
  const { data, failed, loading: metadataLoading } = useAllAssetMetadata();
  const sortedMetadata = useSortedAssetMetadata(data);
  const multiAccountKey = useMemo(() => {
    if (!sortedMetadata || !address) {
      return null;
    }

    return sortedMetadata.map((asset) => [asset.assetId, address]);
  }, [address, sortedMetadata]);
  const multiAccounts = useSubscribeMultiAccounts(
    api?.query?.assets?.account,
    multiAccountKey,
  );

  const { assets, loading } = useAssetTableRows({
    metadata: sortedMetadata,
    metadataLoading,
    accounts: multiAccounts,
    transferableField: "transferrable",
  });

  return (
    <DynamicAssetsTable
      assets={assets}
      columnsDef={columnsDef}
      loading={loading}
      noDataText={failed ? "Failed to load assets" : undefined}
    />
  );
}
