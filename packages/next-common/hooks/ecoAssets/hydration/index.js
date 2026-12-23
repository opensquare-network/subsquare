import useWallet, { getWalletError } from "./common/useWallet";
import { useWalletAssetsTotal } from "./useAssetsTotal";
import { usePositionsWithCatalog } from "./usePositionsTotal";
import { useWalletXykTotal } from "./useXykTotal";
import useBorrowsTotal from "./useBorrowsTotal";
import BigNumber from "bignumber.js";
import { isNil } from "lodash-es";

export default function useHydrationTotalAssetsBalance(address) {
  const hydrationBorrows = useBorrowsTotal(address);
  const holdings = useHoldingsTotal(address);
  if (holdings.error) return holdings;
  const { balance: assetsTotal, isLoading: assetsIsLoading } = holdings;
  const { balance: borrowsTotal, isLoading: borrowsIsLoading } =
    hydrationBorrows;

  const isLoading = assetsIsLoading || borrowsIsLoading;
  const balanceTotal =
    isLoading || isNil(assetsTotal) || isNil(borrowsTotal)
      ? "0"
      : assetsTotal.minus(borrowsTotal || 0).toString();

  if (hydrationBorrows.error) {
    return {
      ...hydrationBorrows,
      error:
        "Unable to calculate your balance because Hydration debt is unavailable.",
    };
  }
  if (!isLoading && holdings.unpriced) {
    return {
      balance: null,
      subtotal: balanceTotal,
      unpriced: holdings.unpriced,
      isLoading,
    };
  }
  return {
    balance: balanceTotal,
    isLoading,
  };
}

function useHoldingsTotal(address) {
  const wallet = useWallet(address);
  const assets = useWalletAssetsTotal(wallet);
  const positions = usePositionsWithCatalog(
    address,
    wallet.catalog,
    wallet.loadPrices,
  );
  const failure = getWalletError(wallet);
  const xyk = useWalletXykTotal(wallet, { enabled: !failure });
  if (failure) return { balance: null, isLoading: false, ...failure };
  const parts = [assets, positions, xyk];
  const isLoading = parts.some((part) => part.isLoading);
  const failed = parts.filter((part) => part.error && part.unpriced);
  const unpriced = [...new Set(parts.flatMap((part) => part.unpriced ?? []))];
  if (failed.length) {
    // A pending wallet batch can still be using the same failed LP quote.
    if (isLoading) return { balance: null, isLoading };
    return {
      balance: null,
      isLoading: false,
      error: failed[0].error,
      unpriced,
      retry: () => failed.forEach((part) => part.retry()),
    };
  }
  const values = parts.map((part) => part.balance ?? part.subtotal);
  if (positions.error) return positions;
  if (assets.error) return assets;
  if (isLoading || values.some(isNil)) return { balance: null, isLoading };

  const balance = values.reduce((sum, value) => sum.plus(value), BigNumber(0));
  return {
    balance,
    isLoading,
    unpriced: unpriced.length ? unpriced : undefined,
  };
}
