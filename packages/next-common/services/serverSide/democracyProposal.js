import { backendApi } from "next-common/services/nextApi";
import { publicProposalConfig } from "next-common/utils/democracy/proposal/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";

async function fetchKintsugiProposalProps(detail, { query: { id } }) {
  const index = detail.referendumIndex ?? detail.onchainData?.referendumIndex;
  const [referendum, { result: summary }] = await Promise.all([
    index == null ? null : backendApi.fetch(`democracy/referendums/${index}`),
    backendApi.fetch("overview/summary"),
  ]);
  return { id, referendum: referendum?.result ?? null, summary: summary ?? {} };
}

export const getKintsugiProposalServerSideProps = getPostDetailServerSideProps(
  publicProposalConfig,
  fetchKintsugiProposalProps,
  { referendum: null },
);
