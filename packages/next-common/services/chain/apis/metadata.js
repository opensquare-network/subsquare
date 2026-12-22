import localForage from "localforage";
import safeLocalStorage from "next-common/utils/safeLocalStorage";

localForage.config({
  name: "subsquare",
  version: 1.0,
});

async function readCachedMetadata(id) {
  try {
    return await localForage.getItem(id);
  } catch {
    return null;
  }
}

export default async function getMetadata(provider) {
  await provider.isReady;
  const [genesisHash, runtimeVersion] = await Promise.all([
    provider.send("chain_getBlockHash", [0]),
    provider.send("state_getRuntimeVersion", []),
  ]);

  const id = `${genesisHash}-${runtimeVersion.specVersion}`;
  const cached = await readCachedMetadata(id);
  if (cached) return { id, metadata: cached };

  // Older clients stored metadata in localStorage.
  const metadata =
    safeLocalStorage.getItem(id) ||
    (await provider.send("state_getMetadata", []));
  try {
    await localForage.setItem(id, metadata);
  } catch {
    // A failed cache write must not trigger RPC failover.
  }

  return { id, metadata };
}
