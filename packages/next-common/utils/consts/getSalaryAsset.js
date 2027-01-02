// The API orders configuration changes by block and event within that block.
// A missing indexer means the current config, not the first historical entry.
export function getSalaryAsset(history, indexer) {
  const height = typeof indexer === "number" ? indexer : indexer?.blockHeight;
  const event = indexer?.eventIndex ?? Infinity;
  const match = history?.findLast(
    (row) =>
      height == null ||
      row.blockHeight < height ||
      (row.blockHeight === height && row.eventIndex <= event),
  );

  // Never display a guessed currency or rescale an unknown asset.
  return match ?? { symbol: "raw", decimals: 0 };
}
