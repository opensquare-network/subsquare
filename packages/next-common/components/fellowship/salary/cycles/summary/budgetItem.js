import SummaryItem from "next-common/components/summary/layout/item";
import LoadableContent from "next-common/components/common/loadableContent";
import { isNil } from "lodash-es";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";

export default function SalaryStatsBudgetItem({ budget, blockHeight, config }) {
  const asset = useSalaryAsset(blockHeight);
  const { decimals, symbol } = config ?? asset;

  return (
    <SummaryItem title="Budget">
      <LoadableContent isLoading={isNil(budget)}>
        <ValueDisplay value={toPrecision(budget, decimals)} symbol={symbol} />
      </LoadableContent>
    </SummaryItem>
  );
}
