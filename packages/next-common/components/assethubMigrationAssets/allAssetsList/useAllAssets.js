import { useMemo } from "react";
import useQueryAllAssetDetail from "next-common/hooks/assets/useQueryAllAssetDetail";
import { buildAssetList } from "next-common/services/assets/lists";
import { useKnownAssetHubAssets } from "../known";
import useAllAssetMetadata from "next-common/components/assethubMigrationAssets/context/assetMetadata";

export default function useAllAssets() {
  const { data: metadata, failed: metadataFailed } = useAllAssetMetadata();
  const { data: details, failed: detailsFailed } = useQueryAllAssetDetail();
  const knownAssetDefs = useKnownAssetHubAssets();

  const data = useMemo(
    () => buildAssetList(metadata, details, knownAssetDefs),
    [metadata, details, knownAssetDefs],
  );

  return { data, failed: metadataFailed || detailsFailed };
}
