import { foreignAssetInfo } from "next-common/utils/consts/foreignAssets";

function getSortKey(asset) {
  const isKnown = !!foreignAssetInfo[asset.assetId];
  const symbol = asset.symbol ? String(asset.symbol).toLowerCase() : "";
  return {
    isKnown: isKnown ? 0 : 1,
    hasSymbol: symbol ? 0 : 1,
    symbol,
    assetId: String(asset.assetId || ""),
  };
}

export function mergeForeignAssets(metadata, details) {
  if (!metadata || !details) {
    return;
  }

  const assetsById = new Map();
  for (const asset of [...metadata, ...details]) {
    const current = assetsById.get(asset.assetId);
    assetsById.set(asset.assetId, { ...current, ...asset });
  }

  return [...assetsById.values()].sort((a, b) => {
    const keyA = getSortKey(a);
    const keyB = getSortKey(b);
    return (
      keyA.isKnown - keyB.isKnown ||
      keyA.hasSymbol - keyB.hasSymbol ||
      keyA.symbol.localeCompare(keyB.symbol) ||
      keyA.assetId.localeCompare(keyB.assetId)
    );
  });
}
