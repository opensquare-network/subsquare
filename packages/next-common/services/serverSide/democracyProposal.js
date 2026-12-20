import { backendApi } from "next-common/services/nextApi";
import { publicProposalConfig } from "next-common/utils/democracy/proposal/detailConfig";
import { democracyReferendumConfig } from "next-common/utils/democracy/referendum/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";
import { fetchOverviewSummaryProps } from "./overviewSummary";

async function fetchKintsugiProposalProps(detail, { query: { id } }) {
  const index = detail.referendumIndex ?? detail.onchainData?.referendumIndex;
  const referendum =
    index == null
      ? null
      : await backendApi.fetch(`${democracyReferendumConfig.apiPath}/${index}`);
  return { id, referendum: referendum?.result ?? null };
}

export const getKintsugiProposalServerSideProps = getPostDetailServerSideProps(
  publicProposalConfig,
  {
    fetchRouteProps: fetchOverviewSummaryProps,
    fetchPostProps: fetchKintsugiProposalProps,
    pendingProps: { referendum: null },
  },
);
