import { useContextApi } from "next-common/context/api";
import { normalizeAssetDetailEntries } from "next-common/services/assets/entries";
import useAssetEntries from "./useAssetEntries";

export default function useQueryAllAssetDetail() {
  const api = useContextApi();
  return useAssetEntries(api, "assets", "asset", normalizeAssetDetailEntries);
}
