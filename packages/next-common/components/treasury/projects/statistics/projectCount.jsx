import SummaryItem from "next-common/components/summary/layout/item";

export default function ProjectCount({ count }) {
  return (
    <SummaryItem title="Projects" className="justify-start">
      <span className="text-textPrimary text20Bold">{count}</span>
    </SummaryItem>
  );
}
