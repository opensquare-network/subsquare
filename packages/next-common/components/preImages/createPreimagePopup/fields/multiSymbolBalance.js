import MultiSymbolBalanceField from "next-common/components/popup/fields/multiSymbolBalanceField";
import TreasuryBalance from "./treasuryBalance";

export function MultiSymbolBalance({
  inputBalance,
  setInputBalance,
  symbol,
  setSymbol,
}) {
  return (
    <MultiSymbolBalanceField
      title="Request"
      inputBalance={inputBalance}
      setInputBalance={setInputBalance}
      symbol={symbol}
      setSymbol={setSymbol}
      status={<TreasuryBalance symbol={symbol} />}
    />
  );
}
