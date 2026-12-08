import SummaryItem from "next-common/components/summary/layout/item";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";

export default function TotalFiatValue({ totalFiat }) {
  return (
    <SummaryItem title="Total" className="justify-start">
      <ValueDisplay
        className="text-textPrimary text20Bold"
        value={toPrecision(totalFiat)}
        symbol=""
        prefix="$"
      />
    </SummaryItem>
  );
}
