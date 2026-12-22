import { useState } from "react";
import { defaultPageSize } from "next-common/utils/constants";
import usePaginationComponent from "./usePaginationComponent";

export default function useClampedPagination({ total, isLoading, filterKey }) {
  const pagination = usePaginationComponent(total, defaultPageSize);
  const { page, setPage } = pagination;
  const [previousFilter, setPreviousFilter] = useState(filterKey);
  const lastPage = Math.max(1, Math.ceil(total / defaultPageSize));
  const validPage = Math.min(lastPage, Math.max(1, page || 1));

  // Correct the shared pager before React renders its children or the rows.
  if (previousFilter !== filterKey) {
    setPreviousFilter(filterKey);
    setPage(1);
  } else if (!isLoading && page !== validPage) {
    setPage(validPage);
  }

  return pagination;
}
