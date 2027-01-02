import SalaryAssetValues from "next-common/components/collectives/salaryAssetValues";
import { differentPaymentAssets } from "../paidAssets";
import MultiProgress from "next-common/components/progress/multiProgress";
import ValueDisplay from "next-common/components/valueDisplay";
import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";
import { cn, toPercentage, toPrecision } from "next-common/utils";

const registreredPaidColor = "var(--theme500)";
const unRegisteredPaidColor = "var(--theme300)";
const bg = "var(--theme100)";

export default function FellowshipCycleProgress({ cycle }) {
  const { indexer, registeredPaid, unRegisteredPaid } = cycle;
  const { budget } = cycle.status;

  if (differentPaymentAssets(cycle) || (!Number(budget) && cycle.paidByAsset)) {
    return (
      <div className="flex flex-wrap gap-4">
        <div>
          Registered Paid
          <SalaryAssetValues salary={cycle.paidByAsset?.registeredPaid} />
        </div>
        <div>
          Unregistered Paid
          <SalaryAssetValues salary={cycle.paidByAsset?.unRegisteredPaid} />
        </div>
      </div>
    );
  }

  const registeredPaidPercentage = toPercentage(registeredPaid / budget, 2);
  const unRegisteredPaidPercentage = toPercentage(unRegisteredPaid / budget, 2);

  const progressItems = [
    {
      percentage: 100,
      start: 0,
      length: registeredPaidPercentage,
      tooltipContent: `${registeredPaidPercentage.toFixed(2)}%`,
      fg: registreredPaidColor,
      bg,
    },
    {
      percentage: 100,
      start: registeredPaidPercentage,
      length: unRegisteredPaidPercentage,
      tooltipContent: `${unRegisteredPaidPercentage.toFixed(2)}%`,
      fg: unRegisteredPaidColor,
      bg,
    },
  ];

  return (
    <div>
      <div className="py-2">
        <MultiProgress progressItems={progressItems} bg={bg} />
      </div>

      <div
        className={cn(
          "mt-2",
          "flex flex-wrap items-center gap-x-4",
          "max-sm:block",
        )}
      >
        <PaidLabel
          color={registreredPaidColor}
          label="Registered Paid"
          value={registeredPaid}
          config={cycle.salaryConfig}
          blockHeight={indexer}
        />
        <PaidLabel
          color={unRegisteredPaidColor}
          label="Unregistered Paid"
          value={unRegisteredPaid}
          config={cycle.salaryConfig}
          blockHeight={indexer}
        />
      </div>
    </div>
  );
}

function PaidLabel({ value, label = "", color = "", config, blockHeight }) {
  const asset = useSalaryAsset(blockHeight);
  const { decimals, symbol } = config ?? asset;

  return (
    <div className="flex items-center gap-x-2 text12Medium">
      <div
        className="w-[11px] h-[11px] rounded-sm"
        style={{ backgroundColor: color }}
      />
      <div className="text-textTertiary">{label}</div>
      <ValueDisplay symbol={symbol} value={toPrecision(value, decimals)} />
    </div>
  );
}
