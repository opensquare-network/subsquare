import { USDT_ASSET_ID } from "next-common/hooks/ecoAssets/hydration/utils/constants";
import { RouteNotFound } from "@galacticcouncil/sdk";
import BigNumber from "bignumber.js";

function formatPrice(result) {
  if (!result?.amount?.isFinite()) return NaN;
  return result.amount.shiftedBy(-result.decimals).decimalPlaces(10).toString();
}

export async function queryAssetPrice(sdk, assetIn, assetOut = USDT_ASSET_ID) {
  if (!assetIn || !assetOut || !sdk) return NaN;
  if (assetIn === assetOut) return 1;

  try {
    const result = await sdk.api.router.getBestSpotPrice(
      assetIn.toString(),
      assetOut.toString(),
    );
    return formatPrice(result);
  } catch (error) {
    console.error(error);
  }

  return NaN;
}

export const NO_ROUTE = Symbol("No route");
export const PRICE_FAILED = Symbol("Price unavailable");

// SDK 10.8.0 swallows both route and pool errors in getBestSpotPrice.
// Only the route lookup's explicit RouteNotFound confirms an unsupported pair.
export async function queryProfilePrice(sdk, id) {
  if (id === USDT_ASSET_ID) return BigNumber(1);
  try {
    const { router } = sdk.api;
    const result = await router.getBestSpotPrice(id, USDT_ASSET_ID);
    if (result === undefined) {
      try {
        await router.getMostLiquidRoute(id, USDT_ASSET_ID);
      } catch (error) {
        if (error instanceof RouteNotFound) return NO_ROUTE;
      }
      return PRICE_FAILED;
    }
    if (!Number.isInteger(result?.decimals) || result.decimals < 0)
      return PRICE_FAILED;
    const price = BigNumber(formatPrice(result));
    return price.isFinite() && price.gt(0) ? price : PRICE_FAILED;
  } catch {
    return PRICE_FAILED;
  }
}
