import SummaryItem from "next-common/components/summary/layout/item";
import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";
import { isNil } from "lodash-es";
import LoadableContent from "next-common/components/common/loadableContent";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { useFellowshipSalaryStats } from "../../../../../hooks/fellowship/salary/useFellowshipSalaryStats";

export default function SalaryStatsRegistrationItem({ cycleData }) {
  const stats = useFellowshipSalaryStats();

  const { totalRegistrations } =
    (cycleData?.isFinal ? cycleData.status : stats) || {};
  const { indexer } = cycleData || {};
  const asset = useSalaryAsset(indexer);
  const { decimals, symbol } = cycleData?.salaryConfig ?? asset;
  const { registeredCount } = cycleData || {};

  return (
    <SummaryItem title="Total Registrations">
      <LoadableContent isLoading={isNil(totalRegistrations)}>
        <ValueDisplay
          value={toPrecision(totalRegistrations, decimals)}
          symbol={symbol}
        />
        {!isNil(registeredCount) && (
          <div className="text12Medium text-textSecondary !ml-0">
            {registeredCount} Members
          </div>
        )}
      </LoadableContent>
    </SummaryItem>
  );
}
