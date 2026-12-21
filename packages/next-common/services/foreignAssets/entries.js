export function normalizeForeignAssetMetadataEntries(entries) {
  return entries
    .map(([key, metadata]) => {
      const location = key.args[0];
      const assetId = location?.hash?.toString();
      if (!assetId) {
        return null;
      }

      return {
        assetId,
        location: location.toJSON(),
        storageLocation: location,
        symbol: metadata.symbol.toHuman(),
        name: metadata.name.toHuman(),
        decimals: metadata.decimals.toNumber(),
        isFrozen: metadata.isFrozen.toJSON(),
      };
    })
    .filter(Boolean);
}

export function normalizeForeignAssetDetailEntries(entries) {
  return entries
    .map(([key, optionalStorage]) => {
      const location = key.args[0];
      const assetId = location?.hash?.toString();
      if (!assetId || !optionalStorage.isSome) {
        return null;
      }

      const detail = optionalStorage.unwrap();
      return {
        assetId,
        location: location.toJSON(),
        owner: detail.owner.toJSON(),
        issuer: detail.issuer.toJSON(),
        admin: detail.admin.toJSON(),
        freezer: detail.freezer.toJSON(),
        supply: detail.supply.toJSON(),
        accounts: detail.accounts.toNumber(),
        status: detail.status.toJSON(),
        isSufficient: detail.isSufficient.toJSON(),
        minBalance: detail.minBalance.toJSON(),
      };
    })
    .filter(Boolean);
}
