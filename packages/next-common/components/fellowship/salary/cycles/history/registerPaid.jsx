import SalaryAssetValues from "next-common/components/collectives/salaryAssetValues";
import Tooltip from "next-common/components/tooltip";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";

function RegisterPaid({ amounts, count, paid, type = "", blockHeight }) {
  const { symbol, decimals } = useSalaryAsset(blockHeight);

  return (
    <div className="max-sm:text-right">
      {amounts ? (
        <SalaryAssetValues salary={amounts} />
      ) : (
        <ValueDisplay value={toPrecision(paid, decimals)} symbol={symbol} />
      )}
      <div>
        <Tooltip
          className="text12Medium text-textSecondary"
          content={!!count && `${count} ${type}`}
        >
          ({count})
        </Tooltip>
      </div>
    </div>
  );
}

export function FellowshipSalaryRegisteredPaid({ cycle = {} }) {
  return (
    <RegisterPaid
      amounts={cycle.paidByAsset?.registeredPaid}
      paid={cycle.registeredPaid}
      count={cycle.registeredPaidCount}
      type="Registers"
      blockHeight={cycle?.indexer?.blockHeight}
    />
  );
}

export function FellowshipSalaryUnregisteredPaid({ cycle = {} }) {
  return (
    <RegisterPaid
      amounts={cycle.paidByAsset?.unRegisteredPaid}
      paid={cycle.unRegisteredPaid}
      count={cycle.unRegisteredPaidCount}
      type="Unregisters"
      blockHeight={cycle?.indexer?.blockHeight}
    />
  );
}
