import { useQuery } from "@tanstack/react-query";
import { backendApi } from "next-common/services/nextApi";
import useRealAddress from "next-common/utils/hooks/useRealAddress";

export default function useMyJudgementRequest(enabled = true) {
  const realAddress = useRealAddress();
  const address = enabled ? realAddress : null;
  // Navigation and the three scrolling prompt copies read the same endpoint.
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["people", "active-request", address],
    enabled: !!address,
    queryFn: async ({ signal }) => {
      if (!address) return null;
      const { result } = await backendApi.fetch(
        `people/identities/${address}/active-request`,
        {},
        { signal },
      );
      return result ?? null;
    },
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return { value: data ?? null, loading: isFetching, fetch: refetch };
}
