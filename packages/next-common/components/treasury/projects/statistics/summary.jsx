import SummaryLayout from "next-common/components/summary/layout/layout";
import TotalFiatValue from "./totalFiatValue";

export default function ProjectStatisticsSummary({ totalFiat }) {
  return (
    <SummaryLayout className="w-auto grid-cols-1 max-sm:w-full max-sm:grid-cols-1">
      <TotalFiatValue totalFiat={totalFiat} />
    </SummaryLayout>
  );
}
