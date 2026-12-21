import { useMemo } from "react";
import { knownAssetsFirst } from "next-common/services/assets/lists";
import { useKnownAssetHubAssets } from "next-common/components/assethubMigrationAssets/known";

export default function useSortedAssetMetadata(allMetadata) {
  const knownAssetDefs = useKnownAssetHubAssets();

  return useMemo(
    () =>
      knownAssetsFirst(
        allMetadata,
        knownAssetDefs?.map((def) => def.assetId),
      ),
    [allMetadata, knownAssetDefs],
  );
}
