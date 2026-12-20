import { backendApi } from "next-common/services/nextApi";
import { publicProposalConfig } from "next-common/utils/democracy/proposal/detailConfig";
import {
  democracyReferendumConfig,
  kintsugiReferendumConfig,
} from "next-common/utils/democracy/referendum/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";
import { fetchOverviewSummaryProps } from "./overviewSummary";

export const getDemocracyReferendumServerSideProps =
  getPostDetailServerSideProps(democracyReferendumConfig);

async function fetchKintsugiReferendumProps(detail, { query: { id } }) {
  const index = detail.proposalIndex ?? detail.onchainData?.publicProposalIndex;
  const proposal =
    index == null
      ? null
      : await backendApi.fetch(`${publicProposalConfig.apiPath}/${index}`);
  return {
    id,
    publicProposal: proposal?.result ?? null,
  };
}

export const getKintsugiReferendumServerSideProps =
  getPostDetailServerSideProps(kintsugiReferendumConfig, {
    fetchRouteProps: fetchOverviewSummaryProps,
    fetchPostProps: fetchKintsugiReferendumProps,
    pendingProps: { publicProposal: null },
  });
