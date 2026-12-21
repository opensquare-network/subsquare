import { normalizeForeignAssetMetadataEntries } from "next-common/services/foreignAssets/entries";
import useForeignAssetEntries from "./useForeignAssetEntries";

export default function useQueryAllForeignAssetMetadata() {
  return useForeignAssetEntries(
    "metadata",
    normalizeForeignAssetMetadataEntries,
  );
}
