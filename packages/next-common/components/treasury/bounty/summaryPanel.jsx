import SummaryItem from "next-common/components/summary/layout/item";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { useChainSettings } from "next-common/context/chain";
import Tooltip from "next-common/components/tooltip";
import { TreasurySummaryWithPapi } from "next-common/components/summary/treasurySummary";
import FieldLoading from "next-common/components/icons/fieldLoading";
import { useBountiesSummary } from "next-common/hooks/treasury/bounty/useBountiesSummary";
import { lowerCase } from "lodash-es";
import PriceDisplay from "next-common/components/summary/treasurySummary/priceDisplay";
import { useContextPapi } from "next-common/context/papi";

export function BountiesSummaryPanelImpl() {
  const { symbol, decimals } = useChainSettings();
  const { groupedTotal, isLoading, totalBalance } = useBountiesSummary();

  if (isLoading) return <FieldLoading />;
  if (!groupedTotal) return <span>-</span>;

  return (
    <>
      <PriceDisplay value={totalBalance} className="!ml-0" />
      <div className="flex items-center gap-x-2 mt-2 !ml-0">
        {Object.entries(groupedTotal).map(([label, value]) => (
          <Tooltip
            key={label}
            content={
              <>
                There are {value.count} {lowerCase(label)} bounties with a total
                value of{" "}
                <ValueDisplay
                  value={toPrecision(value.total, decimals)}
                  symbol={symbol}
                />
              </>
            }
          >
            <BalanceWrapper>
              <div className="inline-flex items-center gap-x-1 text12Medium text-textTertiary">
                <span>{label}</span>
                <span>·</span>
                <span className="text12Medium text-textSecondary">
                  {value.count}
                </span>
                <span>·</span>
              </div>
              <PriceDisplay
                valueClassName="text12Medium h-4"
                value={value.total}
                showExtraInfo={false}
                showTooltip={false}
              />
            </BalanceWrapper>
          </Tooltip>
        ))}
      </div>
    </>
  );
}

export default function BountiesSummaryPanel() {
  const { api: papi, checkPallet, connectionError } = useContextPapi();

  if (!papi && !connectionError) {
    return <FieldLoading />;
  }

  if (papi && !checkPallet("Bounties", "Bounties")) {
    return <TreasurySummaryWithPapi />;
  }

  return (
    <SummaryItem title="Total Bounty Value">
      {connectionError ? <span>-</span> : <BountiesSummaryPanelImpl />}
    </SummaryItem>
  );
}

function BalanceWrapper({ children }) {
  return (
    <div className="bg-neutral200 py-1 px-2 rounded-[4px] flex items-center gap-x-1 h-6 text-textSecondary">
      {children}
    </div>
  );
}
