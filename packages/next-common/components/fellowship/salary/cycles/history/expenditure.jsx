import SalaryAssetValues from "next-common/components/collectives/salaryAssetValues";
import { differentPaymentAssets } from "../paidAssets";
import ValueDisplay from "next-common/components/valueDisplay";
import Progress from "next-common/components/progress";
import { toPercentage, toPrecision } from "next-common/utils";
import Tooltip from "next-common/components/tooltip";
import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";
import BigNumber from "bignumber.js";

export default function FellowshipSalaryExpenditure({ cycle = {} }) {
  const asset = useSalaryAsset(cycle?.indexer);
  const { symbol, decimals } = cycle.salaryConfig ?? asset;
  const split = differentPaymentAssets(cycle);
  if (split) return <SalaryAssetValues salary={split} />;

  const { status = {}, registeredPaid, unRegisteredPaid } = cycle || {};
  const { budget } = status;
  const paid = new BigNumber(registeredPaid || 0)
    .plus(unRegisteredPaid || 0)
    .toFixed(0);

  const percentage = Number(budget) > 0 ? toPercentage(paid / budget) : 0;

  return (
    <div className="max-sm:text-right">
      <div>
        <ValueDisplay
          className="[&_.value-display-symbol]:hidden"
          symbol={symbol}
          value={toPrecision(paid, decimals)}
        />{" "}
        <div className="inline-block text-textTertiary">
          /{" "}
          <ValueDisplay symbol={symbol} value={toPrecision(budget, decimals)} />
        </div>
      </div>

      <Tooltip className="block" content={`${percentage}%`}>
        <Progress
          className="h-1 my-1.5 max-sm:w-32"
          percentage={percentage}
          fg="var(--theme500)"
          bg="var(--theme100)"
        />
      </Tooltip>

      <div className="text12Medium text-textSecondary hidden max-sm:block">
        {percentage}%
      </div>
    </div>
  );
}
