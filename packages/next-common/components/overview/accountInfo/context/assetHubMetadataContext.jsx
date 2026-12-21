import { createContext, useContext } from "react";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import useQueryAllAssetMetadata from "next-common/hooks/assets/useQueryAllAssetMetadata";

const AssetHubMetadataContext = createContext();

export function AssetHubMetadataProvider({ children }) {
  const api = useAssetHubApi();
  const { data } = useQueryAllAssetMetadata(api);
  return (
    <AssetHubMetadataContext.Provider value={data}>
      {children}
    </AssetHubMetadataContext.Provider>
  );
}

export function useAssetHubMetadata() {
  return useContext(AssetHubMetadataContext);
}
