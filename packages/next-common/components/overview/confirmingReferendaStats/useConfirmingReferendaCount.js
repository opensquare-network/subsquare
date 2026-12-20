import { gov2ReferendumsSummaryApi } from "next-common/services/url";
import { backendApi } from "next-common/services/nextApi";
import { useAsync } from "react-use";

export default function useConfirmingReferendaCount() {
  const {
    value: summaryData,
    loading,
    error,
  } = useAsync(async () => {
    const resp = await backendApi.fetch(gov2ReferendumsSummaryApi);
    if (resp?.error) {
      throw new Error(resp.error.message || "Failed to load referenda summary");
    }
    if (!resp?.result) {
      throw new Error("Referenda summary is unavailable");
    }
    return resp.result;
  }, []);
  const failed = !!error;

  return {
    value: !loading && !failed ? summaryData?.confirmingCount ?? 0 : null,
    loading,
    failed,
  };
}
