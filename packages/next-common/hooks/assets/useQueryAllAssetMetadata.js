import { normalizeAssetMetadataEntries } from "next-common/services/assets/entries";
import useAssetEntries from "./useAssetEntries";

export default function useQueryAllAssetMetadata(api) {
  return useAssetEntries(
    api,
    "assets",
    "metadata",
    normalizeAssetMetadataEntries,
  );
}
