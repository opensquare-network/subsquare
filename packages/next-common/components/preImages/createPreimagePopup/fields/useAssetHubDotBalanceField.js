import { useState } from "react";
import { useChainSettings } from "next-common/context/chain";
import CurrencyInput from "next-common/components/currencyInput";
import PopupLabel from "next-common/components/popup/label";
import { TreasuryProvider } from "next-common/context/treasury";
import TreasuryBalance from "./treasuryBalance";

function AssetHubDotBalance({ inputBalance, setInputBalance }) {
  const { symbol } = useChainSettings();

  return (
    <div>
      <PopupLabel text="Request" status={<TreasuryBalance symbol={symbol} />} />
      <CurrencyInput
        value={inputBalance}
        onValueChange={setInputBalance}
        symbol={symbol}
      />
    </div>
  );
}

export default function useAssetHubDotBalanceField() {
  const [inputBalance, setInputBalance] = useState("");

  return {
    value: inputBalance,
    component: (
      <TreasuryProvider>
        <AssetHubDotBalance
          inputBalance={inputBalance}
          setInputBalance={setInputBalance}
        />
      </TreasuryProvider>
    ),
  };
}
