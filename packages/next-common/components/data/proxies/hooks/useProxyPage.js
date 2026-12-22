import { useMemo } from "react";
import useClampedPagination from "next-common/components/pagination/useClampedPagination";
import { defaultPageSize } from "next-common/utils/constants";

export default function useProxyPage(data, isLoading, filterKey) {
  const total = isLoading ? 0 : data.length;
  const { page, component } = useClampedPagination({
    total,
    isLoading,
    filterKey,
  });
  // Tree expansion resets when the rows array changes.
  const rows = useMemo(() => {
    if (isLoading) return [];
    const start = (page - 1) * defaultPageSize;
    return data.slice(start, start + defaultPageSize);
  }, [data, isLoading, page]);
  return { rows, pager: total > 0 ? component : null };
}
