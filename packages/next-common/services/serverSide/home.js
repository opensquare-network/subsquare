import { backendApi } from "next-common/services/nextApi";
import { isAssetHubChain } from "next-common/utils/chain";
import { fetchForumCategories, fetchForumLatestTopics } from "./forum";
import { fetchOverviewSummaryProps } from "./overviewSummary";
import { fetchRecentProposalsProps } from "./recentProposals";
import { fetchOpenGovTracksProps } from "./tracks";

async function fetchRecentSummary() {
  const { result = {} } = await backendApi.fetch("overview/recent/summary");
  return result;
}

export async function fetchHomePageProps() {
  if (isAssetHubChain(process.env.CHAIN)) {
    return {};
  }

  const summaryPromise = fetchRecentSummary();
  const [
    tracksProps,
    recentSummary,
    recentProposals,
    forumLatestTopics,
    forumCategories,
  ] = await Promise.all([
    fetchOpenGovTracksProps(),
    summaryPromise,
    fetchRecentProposalsProps(summaryPromise),
    fetchForumLatestTopics(),
    fetchForumCategories(),
  ]);

  return {
    props: {
      recentProposals,
      overviewSummary: tracksProps.summary || {},
      recentSummary,
      forumLatestTopics,
      forumCategories,
      ...tracksProps,
    },
  };
}

export async function fetchKintsugiHomePageProps() {
  // Kintsugi selects proposal tabs using the full overview counts.
  const overviewPromise = fetchOverviewSummaryProps().then(
    ({ summary }) => summary,
  );
  const [overviewSummary, recentSummary, recentProposals] = await Promise.all([
    overviewPromise,
    fetchRecentSummary(),
    fetchRecentProposalsProps(overviewPromise),
  ]);

  return {
    props: {
      summary: overviewSummary,
      overviewSummary,
      recentSummary: recentSummary ?? {},
      recentProposals,
    },
  };
}
