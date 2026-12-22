import { useApprovedProposalStatistics } from "../hooks/useApprovedProposal";
import ApprovedSummary from "./approvedSummary";

export default function ApprovedProposal() {
  const statistics = useApprovedProposalStatistics();
  return (
    <ApprovedSummary
      title="Proposal"
      tooltip="Approved proposals which will be allocated to beneficiaries automatically by the end of the spend priod"
      href="/treasury/proposals"
      statistics={statistics}
    />
  );
}
