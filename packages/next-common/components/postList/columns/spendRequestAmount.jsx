import { isNil } from "lodash-es";
import { useChainSettings } from "next-common/context/chain";
import { SYMBOL_DECIMALS } from "next-common/utils/consts/asset";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";

export function SpendRequestAmount({
  extractedTreasuryInfo,
  fiatValue,
  showFiatValue = false,
}) {
  let { decimals } = useChainSettings();
  let tooltipOtherContent;

  if (!extractedTreasuryInfo) {
    return "--";
  }

  const { assetKind, amount } = extractedTreasuryInfo;
  const type = assetKind?.type;
  const symbol = assetKind?.symbol;
  if (type !== "native") {
    decimals = SYMBOL_DECIMALS[symbol];
  } else {
    if (showFiatValue && !isNil(fiatValue)) {
      tooltipOtherContent = (
        <>
          <br />${Number(fiatValue).toLocaleString()}
        </>
      );
    }
  }

  return (
    <ValueDisplay
      className="text14Medium text-textPrimary"
      value={toPrecision(amount, decimals)}
      symbol={symbol}
      tooltipOtherContent={tooltipOtherContent}
    />
  );
}
