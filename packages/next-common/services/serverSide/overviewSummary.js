import { backendApi } from "next-common/services/nextApi";
import { overviewSummaryApi } from "next-common/services/url";

export async function fetchOverviewSummaryProps({
  read = (url) => backendApi.fetch(url),
} = {}) {
  const { result: summary } = await read(overviewSummaryApi);
  return { summary: summary ?? {} };
}
