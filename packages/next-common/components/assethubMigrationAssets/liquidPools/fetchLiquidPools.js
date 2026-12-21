import { normalizePools } from "./normalizePools";
import { readForeignHashes, readPoolEntries } from "./poolReads";
import { readPoolReserves } from "./poolReserves";
import { getTvlAnchor } from "./tvlAnchor";
import { buildPoolRows } from "./poolRows";

export async function fetchLiquidPools({ api, client, chain, native }, signal) {
  const entries = await readPoolEntries(api, signal);
  if (signal.aborted) return [];

  const hashes = await readForeignHashes(client, entries.foreignAssets, signal);
  if (signal.aborted) return [];

  const { pools, assets } = normalizePools(entries, native, hashes);
  const withReserves = await Promise.all(
    pools.map((pool) => readPoolReserves(api, pool, signal)),
  );
  if (signal.aborted) return [];

  const anchor = getTvlAnchor(chain, native, withReserves, assets);
  return buildPoolRows(withReserves, anchor, entries.lpFee);
}
