export function createCombinedHashes(oldHashes = [], newHashes = []) {
  const hashes = newHashes.map((data) => ({
    data,
    method: "requestStatusFor",
  }));

  if (!oldHashes.length) return hashes;

  const requestHashes = new Set(newHashes.map(([hash]) => hash));
  for (const item of oldHashes) {
    if (!requestHashes.has(item[0])) {
      hashes.push({ data: item, method: "statusFor" });
    }
  }

  return hashes;
}
