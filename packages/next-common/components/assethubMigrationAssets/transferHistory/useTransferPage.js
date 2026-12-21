import { useEffect } from "react";
import usePaginationComponent from "next-common/components/pagination/usePaginationComponent";
import { defaultPageSize } from "next-common/utils/constants";
import { useTransferCount } from "../context/assetHubTabsProvider";

export default function useTransferPage(address, useHistory) {
  const [count, setCount] = useTransferCount(address);
  const { page, component } = usePaginationComponent(
    count ?? 0,
    defaultPageSize,
  );
  const { value, total, loading, error } = useHistory(
    address,
    page - 1,
    defaultPageSize,
  );

  useEffect(() => {
    if (loading) setCount(undefined);
    else if (error) setCount(null);
    else setCount(total);
  }, [loading, error, total, setCount]);

  return {
    listProps: {
      data: value,
      loading,
      noDataText: error ? "Failed to load transfers" : "No data",
    },
    pagination: component,
  };
}
