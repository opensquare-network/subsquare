import useWallet from "./common/useWallet";
import { useWalletAssetsTotal } from "./useAssetsTotal";
import { usePositionsWithCatalog } from "./usePositionsTotal";
import { useWalletXykTotal } from "./useXykTotal";
import useBorrowsTotal from "./useBorrowsTotal";
import BigNumber from "bignumber.js";
import { useMemo } from "react";
import { isNil } from "lodash-es";

export default function useHydrationTotalAssetsBalance(address) {
  const wallet = useWallet(address);
  const { balance: assetsTotal, isLoading: assetsIsLoading } =
    useWalletAssetsTotal(wallet);
  const { balance: positionsTotal, isLoading: positionsIsLoading } =
    usePositionsWithCatalog(address, wallet.catalog);
  const { balance: xykTotal, isLoading: xykIsLoading } =
    useWalletXykTotal(wallet);
  const { balance: borrowsTotal, isLoading: borrowsIsLoading } =
    useBorrowsTotal(address);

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

  return {
    balance: balanceTotal,
    isLoading,
  };
}
