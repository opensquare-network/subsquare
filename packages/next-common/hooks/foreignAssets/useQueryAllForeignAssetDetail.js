import { normalizeForeignAssetDetailEntries } from "next-common/services/foreignAssets/entries";
import useForeignAssetEntries from "./useForeignAssetEntries";

export default function useQueryAllForeignAssetDetail() {
  return useForeignAssetEntries("asset", normalizeForeignAssetDetailEntries);
}
