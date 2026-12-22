import { useApprovedSpendStatistics } from "../hooks/useApprovedSpend";
import ApprovedSummary from "./approvedSummary";

export default function ApprovedSpend() {
  const statistics = useApprovedSpendStatistics();
  return (
    <ApprovedSummary
      title="Spend"
      tooltip="Approved proposals users need to claim manually"
      href="/treasury/spends?status=approved"
      statistics={statistics}
    />
  );
}
