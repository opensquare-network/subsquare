import SalaryAssetValues from "next-common/components/collectives/salaryAssetValues";
import SummaryItem from "next-common/components/summary/layout/item";
import { isNil } from "lodash-es";
import LoadableContent from "next-common/components/common/loadableContent";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";
import { useFellowshipSalaryStats } from "next-common/hooks/fellowship/salary/useFellowshipSalaryStats";

export default function SalaryStatsUnregisteredItem({ cycleData }) {
  const stats = useFellowshipSalaryStats();

  const { totalUnregisteredPaid } =
    (cycleData?.isFinal ? cycleData.status : stats) || {};
  const { indexer } = cycleData || {};
  const asset = useSalaryAsset(indexer);
  const { decimals, symbol } = cycleData?.salaryConfig ?? asset;
  const { unRegisteredPaidCount } = cycleData || {};

  const payments = cycleData?.isFinal
    ? cycleData.paidByAsset?.unRegisteredPaid
    : null;

  return (
    <SummaryItem title="Total Unregistered Paid">
      <LoadableContent isLoading={!payments && isNil(totalUnregisteredPaid)}>
        {payments ? (
          <SalaryAssetValues salary={payments} align="left" />
        ) : (
          <ValueDisplay
            value={toPrecision(totalUnregisteredPaid, decimals)}
            symbol={symbol}
          />
        )}
        {!isNil(unRegisteredPaidCount) && (
          <div className="text12Medium text-textSecondary !ml-0">
            {unRegisteredPaidCount} Members
          </div>
        )}
      </LoadableContent>
    </SummaryItem>
  );
}
