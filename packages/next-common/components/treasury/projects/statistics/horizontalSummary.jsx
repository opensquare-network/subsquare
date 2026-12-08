import SummaryLayout from "next-common/components/summary/layout/layout";
import ProjectCount from "./projectCount";
import TotalFiatValue from "./totalFiatValue";

export default function HorizontalSummary({ totalFiat, projectCount }) {
  return (
    <SummaryLayout className="w-fit grid-flow-col grid-cols-none gap-x-12 max-md:grid-cols-none max-sm:grid-cols-none">
      <TotalFiatValue totalFiat={totalFiat} />
      <ProjectCount count={projectCount} />
    </SummaryLayout>
  );
}
