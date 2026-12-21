import useSortedForeignAssetMetadata from "./useSortedForeignAssetMetadata";
import useAllForeignAssetMetadata from "./context/foreignAssetMetadata";
import useAssetTableRows from "./useAssetTableRows";
import DynamicForeignAssetsTable from "./dynamicForeignAssetsTable";
import useSubscribeMultiForeignAssetAccounts from "./useSubscribeMultiForeignAssetAccounts";

export default function SubscribedForeignAssetsList({ address, columnsDef }) {
  const {
    data,
    failed,
    loading: metadataLoading,
  } = useAllForeignAssetMetadata();
  const sortedMetadata = useSortedForeignAssetMetadata(data);
  const multiAccounts = useSubscribeMultiForeignAssetAccounts(
    sortedMetadata,
    address,
  );

  const { assets, loading } = useAssetTableRows({
    metadata: sortedMetadata,
    metadataLoading,
    accounts: multiAccounts,
    transferableField: "transferable",
  });

  return (
    <DynamicForeignAssetsTable
      assets={assets}
      columnsDef={columnsDef}
      loading={loading}
      noDataText={failed ? "Failed to load foreign assets" : undefined}
    />
  );
}
