import useApprovedList from "./useApprovedList";
import useApprovedStatistics from "./useApprovedStatistics";

export default function useApprovedProposal() {
  return useApprovedList("treasury/proposals/dotreasury-list", "proposalIndex");
}

function getProposalAsset(item) {
  return { amount: item.onchainData?.value, native: true };
}

export function useApprovedProposalStatistics() {
  const query = useApprovedProposal();
  return useApprovedStatistics(query, getProposalAsset);
}
