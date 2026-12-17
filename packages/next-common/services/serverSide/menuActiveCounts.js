import { backendApi } from "next-common/services/nextApi";
import { overviewActiveCountsApi } from "next-common/services/url";

export async function fetchMenuActiveCountsProps() {
  const { result } = await backendApi.fetch(overviewActiveCountsApi);
  return { summary: result ?? {} };
}
