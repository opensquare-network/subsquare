import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";

export default function getPreimageEntries(papi, name) {
  const storage = papi?.query?.Preimage?.[name];
  if (typeof storage?.getEntries !== "function") return [];
  // BlockPapi appends its own block option.
  return papi instanceof BlockPapi
    ? storage.getEntries()
    : storage.getEntries({ at: "best" });
}
