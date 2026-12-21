// If an ID occurs twice, the first record takes precedence.
function indexByAssetId(assets) {
  const byId = new Map();
  for (const asset of assets) {
    const { assetId } = asset;
    if (!byId.has(assetId)) byId.set(assetId, asset);
  }
  return byId;
}

// Account tables keep the original order of all other subscription keys.
export function knownAssetsFirst(metadata, knownIds = []) {
  if (!metadata) return null;
  if (!knownIds.length) return metadata;

  const byId = new Map(knownIds.map((id) => [id, null]));
  const others = [];
  for (const asset of metadata) {
    const { assetId } = asset;
    if (!byId.has(assetId)) {
      others.push(asset);
    } else if (byId.get(assetId) === null) {
      byId.set(assetId, asset);
    }
  }
  const known = knownIds.map((id) => byId.get(id)).filter(Boolean);
  return known.concat(others);
}

export function buildAssetList(metadata, details, knownAssets = []) {
  if (!metadata || !details) return;

  const detailsById = indexByAssetId(details);
  const assets = metadata.map((asset) => ({
    ...asset,
    ...detailsById.get(asset.assetId),
  }));

  const rank = new Map();
  knownAssets.forEach(({ assetId }, index) => {
    if (!rank.has(assetId)) rank.set(assetId, index);
  });
  const last = knownAssets.length;
  return assets.sort((a, b) => {
    const aRank = rank.get(a.assetId) ?? last;
    const bRank = rank.get(b.assetId) ?? last;
    return aRank - bRank || a.assetId - b.assetId;
  });
}
