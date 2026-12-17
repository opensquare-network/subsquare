import { useEffect } from "react";
import useTransfersHistory from "next-common/utils/hooks/useTransfersHistory";
import { defaultPageSize } from "next-common/utils/constants";
import { useTotalCounts } from "next-common/components/assethubMigrationAssets/context/assetHubTabsProvider";

const useQueryTransfersHistory = (address, page) => {
  const [, setTotalCount] = useTotalCounts();
  const { value, total, loading, error } = useTransfersHistory(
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

export default useQueryTransfersHistory;
