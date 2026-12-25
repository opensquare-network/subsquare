import { useCallback } from "react";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { backendApi } from "next-common/services/nextApi";
import { useReferendaDelegatesRefresh } from "./refreshContext";

export function useReferendaDelegatesData({
  page = 1,
  sort = "",
  pageSize = 18,
}) {
  const { revision, refresh } = useReferendaDelegatesRefresh();
  const load = useCallback(
    async (signal) => {
      const { result, error } = await backendApi.fetch(
        "delegation/referenda/delegates",
        {
          sort: sort === "participation" ? "participation_rate" : sort,
          page,
          pageSize,
        },
        { signal },
      );
      if (error || !result) {
        throw error ?? new Error("Failed to load delegates");
      }
      return result;
    },
    // A successful announcement changes the list without changing the query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [page, sort, pageSize, revision],
  );
  const query = useAsyncQuery(load);

  return {
    data: query?.value ?? null,
    loading: !query,
    error: query?.error ?? null,
    refresh,
  };
}
