import { useState, useEffect, useMemo } from "react";
import BigNumber from "bignumber.js";
import useWallet, { getWalletError } from "./common/useWallet";
import { useHydrationSDK } from "./context/hydrationSDKContext";
import { queryAssetPrice } from "./useAssetsTotal";

export default function useXykTotal(address) {
  return useWalletXykTotal(useWallet(address));
}

export function useWalletXykTotal(wallet, { enabled = true } = {}) {
  const { account, isLoading, catalog } = wallet;
  const failure = getWalletError(wallet, (asset) => asset.isShareToken);
  const ready = enabled && !failure && !isLoading && !catalog.loading;
  const sdk = useHydrationSDK();
  const [result, setResult] = useState(null);
  const shares = useMemo(
    () => [...account.values()].filter(({ asset }) => asset.isShareToken),
    [account],
  );

  useEffect(() => {
    if (!ready || !sdk || !shares.length) return;
    let cancelled = false;

    const calculateTotal = async () => {
      try {
        let totalSum = new BigNumber(0);

        for (const { asset, balance } of shares) {
          if (cancelled) break;

          const transferable = BigNumber(balance.transferable);

          if (transferable.gt(0)) {
            const spotPrice = await queryAssetPrice(sdk, asset.id);

            if (cancelled) break;

            if (!spotPrice || isNaN(spotPrice)) {
              continue;
            }

            const value = transferable
              .shiftedBy(-asset.decimals)
              .multipliedBy(spotPrice);

            if (!value.isNaN()) {
              totalSum = totalSum.plus(value);
            }
          }
        }

        if (!cancelled) {
          setResult({ shares, balance: totalSum.toString() });
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Error calculating XYK total:", error);
          setResult({ shares, balance: "0" });
        }
      }
    };

    calculateTotal();

    return () => {
      cancelled = true;
    };
  }, [shares, sdk, ready]);

  if (failure) return { balance: null, isLoading: false, ...failure };
  if (!ready) return { balance: null, isLoading: true };
  if (!shares.length) return { balance: "0", isLoading: false };
  if (result?.shares !== shares) return { balance: "0", isLoading: true };
  return { balance: result.balance, isLoading: false };
}
