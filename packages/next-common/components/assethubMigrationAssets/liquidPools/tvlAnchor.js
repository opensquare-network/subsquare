import BigNumber from "bignumber.js";
import Chains from "next-common/utils/consts/chains";
import { computeNativeQuotePrice } from "./utils";

const USDC_ASSET_ID = 1337;

export function getTvlAnchor(chain, native, pools, assets) {
  if (chain !== Chains.polkadotAssetHub) {
    return {
      ...native,
      tokenKey: "native",
      nativeAnchorPrice: new BigNumber(1),
    };
  }

  const tokenKey = `asset:${USDC_ASSET_ID}`;
  return {
    tokenKey,
    nativeAnchorPrice: computeNativeQuotePrice(pools, tokenKey),
    symbol: "USDC",
    decimals: assets.get(USDC_ASSET_ID)?.decimals ?? 6,
  };
}
