import { backendApi } from "next-common/services/nextApi";
import { fetchMenuActiveCountsProps } from "next-common/services/serverSide/menuActiveCounts";
import { fetchOverviewSummaryProps } from "next-common/services/serverSide/overviewSummary";
import { defaultPageSize, EmptyList } from "next-common/utils/constants";

export async function fetchList(url, context, params = {}) {
  const { page, page_size: pageSize } = context.query;
  const { result } = await backendApi.fetch(url, {
    ...(params || {}),
    page: page ?? 1,
    pageSize: pageSize ?? defaultPageSize,
    simple: true,
  });

  return result ?? EmptyList;
}

async function fetchListWithSummaryProps(
  url,
  context,
  params,
  fetchSummaryProps,
) {
  const [list, summaryProps] = await Promise.all([
    fetchList(url, context, params),
    fetchSummaryProps(),
  ]);

  return { list, summaryProps };
}

export function fetchListWithMenuActiveCounts(url, context, params = {}) {
  return fetchListWithSummaryProps(
    url,
    context,
    params,
    fetchMenuActiveCountsProps,
  );
}

export function fetchListWithOverviewSummary(url, context, params = {}) {
  return fetchListWithSummaryProps(
    url,
    context,
    params,
    fetchOverviewSummaryProps,
  );
}
