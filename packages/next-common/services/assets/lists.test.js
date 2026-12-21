import { expect, it } from "vitest";
import { buildAssetList, knownAssetsFirst } from "./lists";

function assets(ids) {
  return Object.freeze(ids.map((assetId) => Object.freeze({ assetId })));
}

const metadata = assets([10, 0, 2, 8, 4]);
const known = assets([8, 42, 4]);

it("keeps the configured order but leaves unlisted subscription keys in their original order", () => {
  expect(knownAssetsFirst(metadata, [8, 42, 4])).toEqual(
    assets([8, 4, 10, 0, 2]),
  );
  expect(knownAssetsFirst(metadata, [])).toEqual(metadata);
  expect(knownAssetsFirst(null, [8])).toBeNull();
});

it("keeps metadata-only rows, uses the first matching detail and sorts the remaining IDs numerically", () => {
  const details = [
    { assetId: 2, accounts: 11 },
    { assetId: 2, accounts: 22 },
    { assetId: 42, accounts: 33 },
  ];
  expect(buildAssetList(metadata, details, known)).toEqual([
    { assetId: 8 },
    { assetId: 4 },
    { assetId: 0 },
    { assetId: 2, accounts: 11 },
    { assetId: 10 },
  ]);
});

it("separates waiting for inputs from a completed empty list", () => {
  expect(buildAssetList(undefined, [], known)).toBeUndefined();
  expect(buildAssetList(metadata, undefined, known)).toBeUndefined();
  expect(buildAssetList([], [], known)).toEqual([]);
});

it("reads detail IDs and configured ranks a bounded number of times per entry", () => {
  let reads = 0;
  const ids = Array.from({ length: 512 }, (_, i) => (i * 137) % 512);
  function record(id) {
    return {
      get assetId() {
        reads++;
        return id;
      },
    };
  }
  const details = ids.map(record);
  const priority = ids.slice(0, 16).map(record);
  const result = buildAssetList(assets(ids), details, priority);
  expect(result).toHaveLength(ids.length);
  expect(reads).toBeLessThanOrEqual(4 * (details.length + priority.length));
});
