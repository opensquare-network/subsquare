import { backendApi } from "next-common/services/nextApi";
import { overviewSummaryApi } from "next-common/services/url";

export async function fetchOverviewSummaryProps() {
  const { result: summary } = await backendApi.fetch(overviewSummaryApi);
  return { summary: summary ?? {} };
}
