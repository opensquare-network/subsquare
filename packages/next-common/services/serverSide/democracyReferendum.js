import { backendApi } from "next-common/services/nextApi";
import { publicProposalConfig } from "next-common/utils/democracy/proposal/detailConfig";
import {
  democracyReferendumConfig,
  kintsugiReferendumConfig,
} from "next-common/utils/democracy/referendum/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";

export const getDemocracyReferendumServerSideProps =
  getPostDetailServerSideProps(democracyReferendumConfig);

async function fetchKintsugiReferendumProps(detail, { query: { id } }) {
  const index = detail.proposalIndex ?? detail.onchainData?.publicProposalIndex;
  const [proposal, { result: summary }] = await Promise.all([
    index == null
      ? null
      : backendApi.fetch(`${publicProposalConfig.apiPath}/${index}`),
    backendApi.fetch("overview/summary"),
  ]);
  return {
    id,
    publicProposal: proposal?.result ?? null,
    summary: summary ?? {},
  };
}

export const getKintsugiReferendumServerSideProps =
  getPostDetailServerSideProps(
    kintsugiReferendumConfig,
    fetchKintsugiReferendumProps,
    { publicProposal: null },
  );
