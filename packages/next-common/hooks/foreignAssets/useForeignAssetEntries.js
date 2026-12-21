import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import useAssetEntries from "../assets/useAssetEntries";

export default function useForeignAssetEntries(storage, normalize) {
  const api = useAssetHubApi();
  return useAssetEntries(api, "foreignAssets", storage, normalize);
}
