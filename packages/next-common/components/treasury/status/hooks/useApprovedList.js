import { useCallback, useReducer } from "react";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import nextApi from "next-common/services/nextApi";

const pageSize = 100;

async function fetchApprovedList(path, indexKey, signal) {
  const items = [];
  const seen = new Set();
  let total;
  for (let page = 1; ; page++) {
    const { result, error } = await nextApi.fetch(
      path,
      { page, page_size: pageSize, status: "Approved" },
      { signal },
    );
    if (signal.aborted) return;
    if (error) throw new Error(error.message || "Failed to load approvals");

    // A changed count or overlapping pages can silently omit an approval.
    if (page === 1) total = result?.total;
    if (
      !Number.isSafeInteger(total) ||
      total < 0 ||
      result?.total !== total ||
      result.page !== page ||
      result.pageSize !== pageSize ||
      !Array.isArray(result.items) ||
      result.items.length !== Math.min(pageSize, total - items.length)
    ) {
      throw new Error("Invalid approvals page");
    }
    for (const item of result.items) {
      const index = item?.[indexKey];
      if (!Number.isSafeInteger(index) || index < 0 || seen.has(index)) {
        throw new Error("Invalid or duplicate approval index");
      }
      seen.add(index);
      items.push(item);
    }
    if (items.length === total) return { items, total };
  }
}

export default function useApprovedList(path, indexKey) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const load = useCallback(
    (signal) => fetchApprovedList(path, indexKey, signal),
    // Retry starts a new read from page one with the same filters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path, indexKey, attempt],
  );
  const response = useAsyncQuery(load);
  return {
    result: response?.value,
    loading: !response,
    failed: response?.failed,
    retry,
  };
}
