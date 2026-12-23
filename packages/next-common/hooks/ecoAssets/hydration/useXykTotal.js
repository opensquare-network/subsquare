import { useMemo } from "react";
import BigNumber from "bignumber.js";
import useWallet, { getWalletError } from "./common/useWallet";
import { getProfilePrice } from "./profilePrices";
import usePricedValue from "./usePricedValue";

export default function useXykTotal(address) {
  return useWalletXykTotal(useWallet(address));
}

function valueShares(shares, prices) {
  let total = BigNumber(0);
  for (const { asset, balance } of shares) {
    const price = getProfilePrice(prices, asset.id);
    if (!price) continue;
    const value = BigNumber(balance.transferable)
      .shiftedBy(-asset.decimals)
      .times(price);
    if (!value.isNaN()) total = total.plus(value);
  }
  return total.toString();
}

export function useWalletXykTotal(wallet, { enabled = true } = {}) {
  const { account, isLoading, catalog, loadPrices } = wallet;
  const failure = getWalletError(wallet, (asset) => asset.isShareToken);
  const ready = enabled && !failure && !isLoading && !catalog.loading;
  const plan = useMemo(() => {
    if (!ready) return null;
    const shares = [...account.values()].filter(
      ({ asset, balance }) =>
        asset.isShareToken && BigNumber(balance.transferable).gt(0),
    );
    if (!shares.length) return null;
    return {
      assets: shares.map(({ asset }) => asset),
      value: (prices) => valueShares(shares, prices),
    };
  }, [account, ready]);
  const value = usePricedValue(plan, loadPrices);
  if (failure) return { balance: null, isLoading: false, ...failure };
  if (ready && !plan) return { balance: "0", isLoading: false };
  return value;
}
