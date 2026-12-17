import { useCallback, useEffect, useState } from "react";

export const DEFAULT_TRANSFERS_PAGE_SIZE = 25;

export default function useAccountTransfers({
  apiDomain,
  address,
  page,
  pageSize = DEFAULT_TRANSFERS_PAGE_SIZE,
}) {
  const [attempt, setAttempt] = useState(0);
  const key =
    apiDomain && address ? `${apiDomain}|${address}|${page}|${pageSize}` : null;
  const [state, setState] = useState({
    key: null,
    status: "loading",
    data: null,
    error: null,
  });
  // Keep the pagination summary while another page of the same address loads,
  // so the pager does not collapse between page changes.
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (!apiDomain || !address) {
      setState({ key: null, status: "success", data: null, error: null });
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    setState({ key, status: "loading", data: null, error: null });

    fetch(
      `https://${apiDomain}-api.statescan.io/accounts/${address}/transfers?page=${
        page - 1
      }&page_size=${pageSize}`,
      { signal: controller.signal },
    )
      .then((response) => {
        if (!response.ok) {
          throw new Error(response.statusText);
        }
        return response.json();
      })
      .then((result) => {
        if (cancelled) {
          return;
        }
        setState({ key, status: "success", data: result, error: null });
        setSummary({
          address,
          total: result?.total ?? 0,
          pageSize: result?.pageSize,
        });
      })
      .catch((error) => {
        if (cancelled) {
          return;
        }
        setState({ key, status: "error", data: null, error });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [apiDomain, address, page, pageSize, attempt, key]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  if (!apiDomain || !address) {
    return {
      transfers: null,
      loading: false,
      error: null,
      retry,
      total: 0,
      pageSize: undefined,
    };
  }

  const current = state.key === key;
  const loading = !current || state.status === "loading";
  const error = current && state.status === "error" ? state.error : null;
  const transfers = current && state.status === "success" ? state.data : null;
  const previousSummary =
    summary && summary.address === address ? summary : null;
  const total = transfers
    ? transfers.total ?? 0
    : loading && previousSummary
    ? previousSummary.total
    : 0;
  const currentPageSize = transfers
    ? transfers.pageSize
    : loading && previousSummary
    ? previousSummary.pageSize
    : undefined;

  return {
    transfers,
    loading,
    error,
    retry,
    total,
    pageSize: currentPageSize,
  };
}
