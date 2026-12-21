import useQueryAllForeignAssetMetadata from "next-common/hooks/foreignAssets/useQueryAllForeignAssetMetadata";
import { createContext, useContext } from "react";

const ForeignAssetMetadataContext = createContext(null);

export function ForeignAssetMetadataProvider({ children }) {
  const metadata = useQueryAllForeignAssetMetadata();
  return (
    <ForeignAssetMetadataContext.Provider value={metadata}>
      {children}
    </ForeignAssetMetadataContext.Provider>
  );
}

export default function useAllForeignAssetMetadata() {
  return useContext(ForeignAssetMetadataContext);
}
