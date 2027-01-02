import ValueDisplay from "next-common/components/valueDisplay";
import { getSalaryAsset } from "next-common/utils/consts/getSalaryAsset";
import { toPrecision } from "next-common/utils";
import { useSalaryHistory } from "next-common/hooks/fellowship/salary/useSalaryAsset";

export function useFellowshipSalaryCycleYearlySalaryColumn() {
  const history = useSalaryHistory();
  return {
    name: "Salary",
    width: 160,
    cellRender(data) {
      const { decimals, symbol } = getSalaryAsset(
        history,
        data?.indexer ?? data?.paidIndexer,
      );
      return (
        <ValueDisplay
          value={toPrecision(data.salary, decimals)}
          symbol={symbol}
        />
      );
    },
  };
}
