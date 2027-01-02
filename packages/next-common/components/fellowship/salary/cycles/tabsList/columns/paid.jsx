import ValueDisplay from "next-common/components/valueDisplay";
import { getSalaryAsset } from "next-common/utils/consts/getSalaryAsset";
import { toPrecision } from "next-common/utils";
import { useSalaryHistory } from "next-common/hooks/fellowship/salary/useSalaryAsset";

export function useFellowshipSalaryCyclePaidColumn() {
  const history = useSalaryHistory();
  return {
    name: "Paid",
    width: 160,
    className: "text-right",
    cellRender(data) {
      const { decimals, symbol } = getSalaryAsset(history, data?.paidIndexer);
      return (
        <ValueDisplay
          value={toPrecision(data?.amount, decimals)}
          symbol={symbol}
        />
      );
    },
  };
}
