import { createContext, useContext } from "react";
import { useContextApi } from "next-common/context/api";
import useQueryAllAssetMetadata from "next-common/hooks/assets/useQueryAllAssetMetadata";

const AssetMetadataContext = createContext(null);

export function AssetMetadataProvider({ children }) {
  const api = useContextApi();
  const metadata = useQueryAllAssetMetadata(api);
  return (
    <AssetMetadataContext.Provider value={metadata}>
      {children}
    </AssetMetadataContext.Provider>
  );
}

export default function useAllAssetMetadata() {
  return useContext(AssetMetadataContext);
}
