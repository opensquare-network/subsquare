import { useState } from "react";
import USDxBalanceField from "next-common/components/popup/fields/usdxBalanceField";
import { TreasuryProvider } from "next-common/context/treasury";
import { useChain } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import TreasuryBalance, { FellowshipTreasuryBalance } from "./treasuryBalance";

export function USDxBalance({
  inputBalance,
  setInputBalance,
  symbol,
  setSymbol,
}) {
  const isCollectives = useChain() === Chains.collectives;
  const Balance = isCollectives ? FellowshipTreasuryBalance : TreasuryBalance;
  return (
    <USDxBalanceField
      title="Request"
      inputBalance={inputBalance}
      setInputBalance={setInputBalance}
      symbol={symbol}
      setSymbol={setSymbol}
      symbolOptions={isCollectives ? ["HOLLAR"] : undefined}
      status={<Balance symbol={symbol} />}
    />
  );
}

export default function useUSDxBalanceField() {
  const chain = useChain();
  const [inputBalance, setInputBalance] = useState("");
  const [symbol, setSymbol] = useState(
    chain === Chains.collectives ? "HOLLAR" : "USDT",
  );

  return {
    value: [inputBalance, symbol],
    component: (
      <TreasuryProvider>
        <USDxBalance
          inputBalance={inputBalance}
          setInputBalance={setInputBalance}
          symbol={symbol}
          setSymbol={setSymbol}
        />
      </TreasuryProvider>
    ),
  };
}
