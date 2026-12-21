import {
  decodeSymbol,
  getPoolAssetId,
  parseTokenLocation,
  stringifyLocation,
} from "./utils";

function indexMetadata(entries, keyOf) {
  const metadata = new Map();
  for (const {
    keyArgs: [key],
    value,
  } of entries) {
    metadata.set(keyOf(key), {
      symbol: decodeSymbol(value.symbol),
      decimals: value.decimals ?? 0,
    });
  }
  return metadata;
}

function normalizeToken(location, { native, assets, foreignAssets, hashes }) {
  const { type, assetId } = parseTokenLocation(location);
  if (type === "native") {
    return { type, key: "native", location, ...native, hasName: true };
  }

  const foreign = type === "foreign";
  const id = foreign ? stringifyLocation(location) : assetId;
  const metadata = foreign ? foreignAssets.get(id) : assets.get(id);
  if (!metadata?.symbol) return null;

  return {
    type,
    key: `${type}:${id}`,
    location,
    assetId: foreign ? hashes.get(id) : assetId,
    ...metadata,
    hasName: true,
  };
}

export function normalizePools(entries, native, hashes) {
  const poolAssets = new Map(
    entries.poolAssets.map(({ keyArgs: [id], value }) => [Number(id), value]),
  );
  const assets = indexMetadata(entries.assets, Number);
  const foreignAssets = indexMetadata(entries.foreignAssets, stringifyLocation);
  const metadata = { native, assets, foreignAssets, hashes };

  const pools = [];
  for (const { keyArgs, value } of entries.pools) {
    const poolAssetId = getPoolAssetId(value);
    const poolAsset = poolAssets.get(poolAssetId);
    // PAPI stores the two locations together as a single tuple key.
    const [first, second] = keyArgs[0] ?? [];
    if (!poolAsset?.owner || !first || !second) continue;

    const token1 = normalizeToken(first, metadata);
    const token2 = normalizeToken(second, metadata);
    if (!token1 || !token2) continue;

    pools.push({
      poolAssetId,
      owner: poolAsset.owner,
      supply: poolAsset.supply?.toString() ?? "0",
      token1,
      token2,
    });
  }
  return { pools, assets };
}
