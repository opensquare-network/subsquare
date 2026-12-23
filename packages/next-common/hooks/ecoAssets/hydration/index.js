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
  return {
    balance: balanceTotal,
    isLoading,
  };
}

function useHoldingsTotal(address) {
  const wallet = useWallet(address);
  const assets = useWalletAssetsTotal(wallet);
  const positions = usePositionsWithCatalog(address, wallet.catalog);
  const failure = getWalletError(wallet);
  const xyk = useWalletXykTotal(wallet, { enabled: !failure });
  if (failure) return { balance: null, isLoading: false, ...failure };
  const isLoading = assets.isLoading || positions.isLoading || xyk.isLoading;
  const values = [assets.balance, positions.balance, xyk.balance];
  if (positions.error) return positions;
  if (assets.error) return assets;
  if (isLoading || values.some(isNil)) return { balance: null, isLoading };

  const balance = BigNumber(assets.balance || 0)
    .plus(positions.balance || 0)
    .plus(xyk.balance || 0);
  return { balance, isLoading };
}
