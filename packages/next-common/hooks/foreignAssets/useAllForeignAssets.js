import { useMemo } from "react";
import useQueryAllForeignAssetMetadata from "next-common/hooks/foreignAssets/useQueryAllForeignAssetMetadata";
import useQueryAllForeignAssetDetail from "next-common/hooks/foreignAssets/useQueryAllForeignAssetDetail";
import { mergeForeignAssets } from "next-common/services/foreignAssets/merge";

export default function useAllForeignAssets() {
  const { data: metadata, loading: metadataLoading } =
    useQueryAllForeignAssetMetadata();
  const { data: details, loading: detailsLoading } =
    useQueryAllForeignAssetDetail();

  const assets = useMemo(
    () => mergeForeignAssets(metadata, details),
    [metadata, details],
  );

  return {
    data: assets,
    loading: metadataLoading || detailsLoading,
  };
}
