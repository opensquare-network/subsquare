import BigNumber from "bignumber.js";
import {
  calculate_liquidity_out,
  calculate_liquidity_lrna_out,
} from "@galacticcouncil/math-omnipool";
import {
  fetchAssetPrices,
  getPrice,
  hasValidDecimals,
  toBigNumber,
  toHumanAmount,
} from "next-common/hooks/hydrationTreasuryAssets/valuation";
import { HUB_ID, QUINTILL, TYPE_MAPPING } from "./utils/constants";
import { getTargetTypePools } from "./utils/assetUtils";

export async function fetchOmnipoolTokens(sdk) {
  const tokens = new Map();
  try {
    const pools = await getTargetTypePools(sdk.api, TYPE_MAPPING.omnipool);
    for (const pool of pools) {
      for (const token of pool.tokens ?? []) {
        const id = token?.id?.toString();
        if (id && id !== HUB_ID) tokens.set(id, token);
      }
    }
  } catch (error) {
    console.error("Error fetching Hydration Omnipool tokens:", error);
  }
  return tokens;
}

function getLiquidityParams(position, token) {
  const [nom, denom] = position.price.map(toBigNumber);
  if (!nom?.gt(0) || !denom?.gt(0)) return null;
  const params = [
    token.balance,
    token.hubReserves ?? token.hubReserve,
    token.shares,
    position.amount,
    position.shares,
  ].map(toBigNumber);
  if (!params.every((value) => value.isInteger() && value.gt(0))) return null;
  return [
    ...params.map((value) => value.toFixed(0)),
    nom.div(denom).shiftedBy(QUINTILL).toFixed(0),
    params[4].toFixed(0),
    "0",
  ];
}

function valuePosition({ params, asset }, hub, prices) {
  const price = getPrice(prices, asset.id);
  const hubPrice = getPrice(prices, HUB_ID);
  if (!price || !hubPrice) return 0;
  try {
    const amount = BigNumber(calculate_liquidity_out(...params));
    if (!amount.isFinite() || amount.isNegative()) return 0;
    const lrna = toBigNumber(calculate_liquidity_lrna_out(...params));
    const value = toHumanAmount(amount, asset.decimals).times(price);
    return lrna.gt(0)
      ? value.plus(toHumanAmount(lrna, hub.decimals).times(hubPrice))
      : value;
  } catch (error) {
    console.error("Error valuing Hydration position:", error);
    return 0;
  }
}

export async function valuePositions(sdk, data, catalog, tokens) {
  const ids = new Set();
  const positions = [];
  if (hasValidDecimals(catalog.hub)) {
    for (const position of data.liquidityPositions) {
      const token = tokens.get(position.assetId);
      const asset =
        catalog.shareTokensMap.get(position.assetId) ??
        catalog.all.get(position.assetId);
      if (!token || !hasValidDecimals(asset)) continue;
      const params = getLiquidityParams(position, token);
      if (!params) continue;
      positions.push({ params, asset });
      ids.add(asset.id);
      ids.add(HUB_ID);
    }
  }

  const byPool = new Map(
    catalog.shareTokens.map((asset) => [asset.poolAddress, asset]),
  );
  const deposits = [];
  for (const deposit of data.xykDeposits) {
    const asset = byPool.get(deposit.ammPoolId);
    const shares = toBigNumber(deposit.shares);
    if (!hasValidDecimals(asset) || !shares.isInteger() || !shares.gt(0))
      continue;
    deposits.push({ asset, shares });
    ids.add(asset.id);
  }

  const prices = await fetchAssetPrices(sdk, ids);
  let total = BigNumber(0);
  for (const position of positions) {
    total = total.plus(valuePosition(position, catalog.hub, prices));
  }
  for (const { asset, shares } of deposits) {
    const price = getPrice(prices, asset.id);
    if (price) {
      total = total.plus(toHumanAmount(shares, asset.decimals).times(price));
    }
  }
  return total.toString();
}
