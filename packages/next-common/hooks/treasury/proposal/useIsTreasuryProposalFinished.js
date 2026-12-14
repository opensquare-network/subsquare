import {
  useOnchainData,
  usePostResource,
  usePostState,
} from "next-common/context/post";

export default function useIsTreasuryProposalFinished() {
  const state = usePostState();
  const { isFinal } = useOnchainData();
  const { stopOnApproval } = usePostResource().capabilities.treasuryProposal;
  return (
    isFinal === true ||
    ["Awarded", "Rejected", "Removed"].includes(state) ||
    (stopOnApproval && state === "Approved")
  );
}
