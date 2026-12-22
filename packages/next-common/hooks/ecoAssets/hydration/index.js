import useAssetsTotal from "./useAssetsTotal";
import usePositionsTotal from "./usePositionsTotal";
import useXykTotal from "./useXykTotal";
import useBorrowsTotal from "./useBorrowsTotal";
import BigNumber from "bignumber.js";
import { useMemo } from "react";
import { isNil } from "lodash-es";

export default function useHydrationTotalAssetsBalance(address) {
  const hydrationBorrows = useBorrowsTotal(address);
  const { balance: assetsTotal, isLoading: assetsIsLoading } =
    useAssetsTotal(address);
  const { balance: positionsTotal, isLoading: positionsIsLoading } =
    usePositionsTotal(address);
  const { balance: xykTotal, isLoading: xykIsLoading } = useXykTotal(address);
  const { balance: borrowsTotal, isLoading: borrowsIsLoading } =
    hydrationBorrows;

  const isLoading =
    assetsIsLoading || positionsIsLoading || xykIsLoading || borrowsIsLoading;

  const balanceTotal = useMemo(() => {
    if (isLoading) {
      return "0";
    }

    const values = [assetsTotal, positionsTotal, xykTotal, borrowsTotal];
    if (values.some((v) => isNil(v))) {
      return "0";
    }

    return BigNumber(assetsTotal || 0)
      .plus(positionsTotal || 0)
      .plus(xykTotal || 0)
      .minus(borrowsTotal || 0)
      .toString();
  }, [isLoading, assetsTotal, positionsTotal, xykTotal, borrowsTotal]);

  if (hydrationBorrows.error) return hydrationBorrows;
  return {
    balance: balanceTotal,
    isLoading,
  };
}
