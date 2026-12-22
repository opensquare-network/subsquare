import { useState, useEffect, useMemo } from "react";
import BigNumber from "bignumber.js";
import useWallet from "./common/useWallet";
import { useHydrationSDK } from "./context/hydrationSDKContext";
import { queryAssetPrice } from "./useAssetsTotal";

export default function useXykTotal(address) {
  return useWalletXykTotal(useWallet(address));
}

export function useWalletXykTotal({ account, isLoading, catalog }) {
  const sdk = useHydrationSDK();
  const [result, setResult] = useState(null);
  const shares = useMemo(
    () => [...account.values()].filter(({ asset }) => asset.isShareToken),
    [account],
  );

  useEffect(() => {
    if (!sdk || !shares.length) return;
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
  }, [shares, sdk]);

  if (!shares.length)
    return { balance: "0", isLoading: isLoading || catalog.loading };
  if (result?.shares !== shares) return { balance: "0", isLoading: true };
  return { balance: result.balance, isLoading: false };
}
