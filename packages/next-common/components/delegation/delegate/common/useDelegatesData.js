import { useCallback, useReducer } from "react";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { backendApi } from "next-common/services/nextApi";
import { useDelegatesRefresh } from "./refreshContext";

export function useDelegatesData({ tab, page = 1, sort = "", pageSize = 18 }) {
  const { revision } = useDelegatesRefresh(tab);
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const load = useCallback(
    async (signal) => {
      const { result, error } = await backendApi.fetch(
        `delegation/${tab.toLowerCase()}/delegates`,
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
    [tab, page, sort, pageSize, revision, attempt],
  );
  const query = useAsyncQuery(load);

  return {
    data: query?.value ?? null,
    loading: !query,
    error: query?.error ?? null,
    retry,
  };
}
