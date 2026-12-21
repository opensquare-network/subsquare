import Loading from "next-common/components/loading";
import ValueDisplay from "next-common/components/valueDisplay";
import { useTreasuryAssetBalance } from "next-common/hooks/treasury/useAssetBalance";
import useAssetHubTreasuryBalanceFromCollectives from "next-common/hooks/treasury/useAssetHubTreasuryBalanceFromCollectives";
import { toPrecision } from "next-common/utils";

function BalanceValue({ symbol, balance, decimals, loading }) {
  if (loading) return <Loading size={16} />;
  if (balance == null) return <span>Unavailable</span>;
  return (
    <ValueDisplay value={toPrecision(balance, decimals)} symbol={symbol} />
  );
}

function BalanceStatus({ symbol, result }) {
  return (
    <div className="flex items-center gap-[8px] text14Medium text-textPrimary [&_.value-display-symbol]:text-textPrimary">
      <span className="text14Medium text-textTertiary">Treasury Balance</span>
      <BalanceValue symbol={symbol} {...result} />
    </div>
  );
}

export default function TreasuryBalance({ symbol }) {
  const result = useTreasuryAssetBalance(symbol);
  return <BalanceStatus symbol={symbol} result={result} />;
}

export function FellowshipTreasuryBalance({ symbol }) {
  const result = useAssetHubTreasuryBalanceFromCollectives(symbol);
  return <BalanceStatus symbol={symbol} result={result} />;
}
