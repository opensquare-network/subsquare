import { getLocationHash, stringifyLocation } from "./utils";

async function readForeignMetadata(api, signal) {
  try {
    return await api.query.ForeignAssets.Metadata.getEntries({ signal });
  } catch (error) {
    if (!signal.aborted) {
      console.warn("Failed to get ForeignAssets.Metadata entries:", error);
    }
    return [];
  }
}

export async function readPoolEntries(api, signal) {
  const [pools, poolAssets, assets, foreignAssets, lpFee] = await Promise.all([
    api.query.AssetConversion.Pools.getEntries({ signal }),
    api.query.PoolAssets.Asset.getEntries({ signal }),
    api.query.Assets.Metadata.getEntries({ signal }),
    readForeignMetadata(api, signal),
    api.constants.AssetConversion.LPFee({ signal }),
  ]);
  return { pools, poolAssets, assets, foreignAssets, lpFee };
}

// Hashes are optional icon IDs. Keep successful IDs even if one location fails.
export async function readForeignHashes(client, entries, signal) {
  const hashes = new Map();
  const results = await Promise.allSettled(
    entries.map(async ({ keyArgs: [location] }) => {
      const hash = await getLocationHash(client, location);
      if (hash) hashes.set(stringifyLocation(location), hash);
    }),
  );
  const failure = results.find((result) => result.status === "rejected");
  if (failure && !signal.aborted) {
    console.error(
      "Failed to compute foreign token location hashes",
      failure.reason,
    );
  }
  return hashes;
}
