import { isNil } from "lodash-es";
import { SpendRequestAmount } from "next-common/components/postList/columns/spendRequestAmount";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { CHAIN } from "next-common/utils/constants";
import getChainSettings from "next-common/utils/consts/settings";

export function getRequestColumn() {
  return {
    name: "Request",
    className: "w-40 text-left",
    cellRender(data) {
      const { decimals, symbol } = getChainSettings(CHAIN);
      const fiatValue = !isNil(data.fiatValue)
        ? toPrecision(data.fiatValue, 0, 2)
        : null;
      if (!isNil(data.value)) {
        return (
          <ValueDisplay
            className="text14Medium text-textPrimary"
            value={toPrecision(data.value, decimals)}
            symbol={symbol}
            tooltipOtherContent={
              !isNil(fiatValue) && (
                <>
                  <br />${Number(fiatValue).toLocaleString()}
                </>
              )
            }
          />
        );
      }

      return "--";
    },
  };
}

export function getSpendRequestColumn() {
  return {
    name: "Request",
    className: "w-40 text-left",
    cellRender(data) {
      return (
        <SpendRequestAmount
          showFiatValue
          fiatValue={data.fiatValue}
          extractedTreasuryInfo={data.extracted}
        />
      );
    },
  };
}
