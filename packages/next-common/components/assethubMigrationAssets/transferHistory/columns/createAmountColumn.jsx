import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";

export default function createAmountColumn(getMetadata) {
  return {
    name: "Amount",
    style: { textAlign: "right", width: "160px", minWidth: "160px" },
    render: (item) => {
      const { decimals, symbol } = getMetadata(item) ?? {};
      return (
        <span key="amount" className="text14Medium text-textPrimary">
          {decimals == null ? (
            "-"
          ) : (
            <ValueDisplay
              value={toPrecision(item.balance, decimals)}
              symbol={symbol}
            />
          )}
        </span>
      );
    },
  };
}
