// An ordinary asset ID may refer to different assets at different heights.
export function assetVersion({ assetId, assetHeight }) {
  return `${assetId}_${assetHeight}`;
}

export function foreignAssetId({ assetId }) {
  return assetId;
}

export async function attachMetadata(transfers, keyOf, readMetadata, signal) {
  const assets = new Map();
  for (const transfer of transfers) {
    assets.set(keyOf(transfer), transfer);
  }

  const entries = await Promise.all(
    Array.from(assets, async ([key, transfer]) => [
      key,
      await readMetadata(transfer),
    ]),
  );
  signal?.throwIfAborted();

  const metadata = new Map(entries);
  return transfers.map((transfer) => ({
    ...transfer,
    metadata: metadata.get(keyOf(transfer)),
  }));
}
