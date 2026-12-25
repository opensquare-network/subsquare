import AssetReadError from "./assetReadError";
import useSortedForeignAssetMetadata from "./useSortedForeignAssetMetadata";
import useAllForeignAssetMetadata from "./context/foreignAssetMetadata";
import useAssetTableRows from "./useAssetTableRows";
import DynamicForeignAssetsTable from "./dynamicForeignAssetsTable";
import useSubscribeMultiForeignAssetAccounts from "./useSubscribeMultiForeignAssetAccounts";

export default function SubscribedForeignAssetsList({ address, columnsDef }) {
  const metadataQuery = useAllForeignAssetMetadata();
  const sortedMetadata = useSortedForeignAssetMetadata(metadataQuery.data);
  const balances = useSubscribeMultiForeignAssetAccounts(
    sortedMetadata,
    address,
  );

  const { assets, loading, retry } = useAssetTableRows({
    metadata: sortedMetadata,
    address,
    kind: "foreignAssets",
    metadataQuery,
    balances,
    transferableField: "transferable",
  });

  if (retry) return <AssetReadError retry={retry} foreign />;
  return (
    <DynamicForeignAssetsTable
      assets={assets}
      columnsDef={columnsDef}
      loading={loading}
    />
  );
}
