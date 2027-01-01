import { useRouter } from "next/router";
import nextApi from "next-common/services/nextApi";
import { defaultPageSize, EmptyList } from "next-common/utils/constants";
import { upperFirst } from "lodash-es";
import { usePendingSpendsFromContext } from "next-common/components/treasury/spends/pendingContext";
import { useEffect, useMemo, useState } from "react";

export default function useTreasurySpendsList() {
  const router = useRouter();
  const { claimable = [], loading: pendingSpendsLoading } =
    usePendingSpendsFromContext();
  const {
    page = 1,
    page_size: pageSize = defaultPageSize,
    status,
    symbol,
    valid_only: validOnlyQuery,
  } = router.query;
  const validOnly = validOnlyQuery === "true" || validOnlyQuery === true;
  const claimableIds = validOnly ? claimable.join(",") : "";
  const shouldWaitPendingSpends = validOnly && pendingSpendsLoading;
  const [response, setResponse] = useState(null);

  const filters = useMemo(() => {
    if (
      !router.isReady ||
      shouldWaitPendingSpends ||
      (validOnly && !claimableIds)
    ) {
      return null;
    }
    const params = { pageSize, simple: true };
    if (status) params.status = upperFirst(status);
    if (symbol) params.symbol = symbol;
    if (validOnly) {
      params.valid_only = true;
      params.ids = claimableIds;
    }
    return params;
  }, [
    router.isReady,
    pageSize,
    status,
    symbol,
    validOnly,
    shouldWaitPendingSpends,
    claimableIds,
  ]);

  const [attempt, setAttempt] = useState(0);
  const request = useMemo(
    () => filters && { filters, page, attempt },
    [filters, page, attempt],
  );
  useEffect(() => {
    if (!request) return;
    const controller = new AbortController();
    const { signal } = controller;
    const params = { ...request.filters, page: request.page };
    function finish(spends) {
      if (!signal.aborted) {
        setResponse({ request, spends: spends ?? EmptyList, failed: !spends });
      }
    }
    nextApi.fetch("treasury/spends", params, { signal }).then(
      ({ result }) => finish(result),
      () => finish(null),
    );
    return () => controller.abort();
  }, [request]);

  // Keep the pager available while moving between pages of the same list.
  return {
    filtered: !!(status || symbol || validOnly),
    retry:
      response?.request === request && response?.failed
        ? () => setAttempt((value) => value + 1)
        : null,
    spends: response?.request.filters === filters ? response.spends : EmptyList,
    loading:
      shouldWaitPendingSpends ||
      Boolean(request && response?.request !== request),
  };
}
