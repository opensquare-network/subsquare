import { computePoolTvl, formatAmount, toTokenUnits } from "./utils";

function compareTvlDesc(a, b) {
  if (!a.tvl) return b.tvl ? 1 : 0;
  if (!b.tvl) return -1;
  return b.tvl.comparedTo(a.tvl);
}

function formatRow({ pool, tvl }, anchor, lpFee) {
  const [first, second] = pool.reserves;
  return {
    ...pool,
    reserve1: formatAmount(toTokenUnits(first, pool.token1.decimals)),
    reserve2: formatAmount(toTokenUnits(second, pool.token2.decimals)),
    tvl: tvl ? formatAmount(toTokenUnits(tvl, anchor.decimals)) : null,
    tvlSymbol: anchor.symbol,
    lpFee,
  };
}

export function buildPoolRows(pools, anchor, lpFee) {
  return pools
    .map((pool) => ({
      pool,
      tvl: computePoolTvl(pool, anchor.tokenKey, anchor.nativeAnchorPrice),
    }))
    .sort(compareTvlDesc)
    .map((item) => formatRow(item, anchor, lpFee));
}
