import { useMemo } from "react";
import useQueryAllForeignAssetMetadata from "next-common/hooks/foreignAssets/useQueryAllForeignAssetMetadata";
import useQueryAllForeignAssetDetail from "next-common/hooks/foreignAssets/useQueryAllForeignAssetDetail";
import { mergeForeignAssets } from "next-common/services/foreignAssets/merge";

export default function useAllForeignAssets() {
  const metadata = useQueryAllForeignAssetMetadata();
  const details = useQueryAllForeignAssetDetail();
  const failed = metadata.failed || details.failed;

  const assets = useMemo(
    () => mergeForeignAssets(metadata.data, details.data),
    [metadata.data, details.data],
  );

  return {
    data: assets,
    loading: !failed && (metadata.loading || details.loading),
    failed,
    error: metadata.error ?? details.error,
  };
}
