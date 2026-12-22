import useWallet from "./common/useWallet";
import { useWalletAssetsTotal } from "./useAssetsTotal";
import { usePositionsWithCatalog } from "./usePositionsTotal";
import { useWalletXykTotal } from "./useXykTotal";
import useBorrowsTotal from "./useBorrowsTotal";
import BigNumber from "bignumber.js";
import { isNil } from "lodash-es";

export default function useHydrationTotalAssetsBalance(address) {
  const hydrationBorrows = useBorrowsTotal(address);
  const { balance: assetsTotal, isLoading: assetsIsLoading } =
    useHoldingsTotal(address);
  const { balance: borrowsTotal, isLoading: borrowsIsLoading } =
    hydrationBorrows;

  const isLoading = assetsIsLoading || borrowsIsLoading;
  const balanceTotal =
    isLoading || isNil(assetsTotal) || isNil(borrowsTotal)
      ? "0"
      : assetsTotal.minus(borrowsTotal || 0).toString();

  if (hydrationBorrows.error) return hydrationBorrows;
  return {
    balance: balanceTotal,
    isLoading,
  };
}

function useHoldingsTotal(address) {
  const wallet = useWallet(address);
  const assets = useWalletAssetsTotal(wallet);
  const positions = usePositionsWithCatalog(address, wallet.catalog);
  const xyk = useWalletXykTotal(wallet);
  const isLoading = assets.isLoading || positions.isLoading || xyk.isLoading;
  const values = [assets.balance, positions.balance, xyk.balance];
  if (isLoading || values.some(isNil)) return { balance: null, isLoading };

  const balance = BigNumber(assets.balance || 0)
    .plus(positions.balance || 0)
    .plus(xyk.balance || 0);
  return { balance, isLoading };
}
