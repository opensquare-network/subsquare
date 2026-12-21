function decodeMetadataField(field) {
  try {
    return field.toUtf8();
  } catch {
    return field.toHuman();
  }
}

export function normalizeAssetMetadataEntries(entries) {
  return entries.map(([key, metadata]) => ({
    assetId: key.args[0].toNumber(),
    symbol: decodeMetadataField(metadata.symbol),
    name: decodeMetadataField(metadata.name),
    decimals: metadata.decimals.toNumber(),
    isFrozen: metadata.isFrozen.toJSON(),
  }));
}

export function normalizeAssetDetailEntries(entries) {
  return entries
    .filter(([, value]) => value.isSome)
    .map(([key, optionalStorage]) => {
      const detail = optionalStorage.unwrap();
      return {
        assetId: key.args[0].toNumber(),
        owner: detail.owner.toJSON(),
        issuer: detail.issuer.toJSON(),
        admin: detail.admin.toJSON(),
        freezer: detail.freezer.toJSON(),
        supply: detail.supply.toJSON(),
        accounts: detail.accounts.toNumber(),
        status: detail.status.toJSON(),
      };
    });
}
