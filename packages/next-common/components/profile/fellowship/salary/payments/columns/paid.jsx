import ValueDisplay from "next-common/components/valueDisplay";
import { getSalaryAsset } from "next-common/utils/consts/getSalaryAsset";
import { toPrecision } from "next-common/utils";
import { useSalaryHistory } from "next-common/hooks/fellowship/salary/useSalaryAsset";

export function useProfileFellowshipSalaryPaymentPaidColumn(props = {}) {
  const history = useSalaryHistory();

  return {
    name: "Paid",
    width: 160,
    className: "text-right",
    cellRender(data, idx) {
      const { decimals, symbol } = getSalaryAsset(history, data?.paidIndexer);
      return (
        <ValueDisplay
          key={idx}
          value={toPrecision(data.amount ?? data.salary, decimals)}
          symbol={symbol}
        />
      );
    },
    ...props,
  };
}
