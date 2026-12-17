import { useEffect } from "react";
import useForeignAssetTransfers from "./useForeignAssetTransfers";
import { defaultPageSize } from "next-common/utils/constants";
import { useTotalCounts } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";

const useQueryForeignAssetTransfers = (address, page) => {
  const [, setTotalCount] = useTotalCounts();
  const { value, total, loading, error } = useForeignAssetTransfers(
    address,
    page,
    defaultPageSize,
  );

  useEffect(() => {
    if (!loading && !error) {
      setTotalCount("transfers", total);
    }
  }, [loading, error, total, setTotalCount]);

  return {
    list: value,
    total,
    loading,
    error,
  };
};

export default useQueryForeignAssetTransfers;
