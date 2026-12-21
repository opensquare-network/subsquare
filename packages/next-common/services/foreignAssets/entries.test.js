import { expect, it, vi } from "vitest";
import {
  normalizeForeignAssetDetailEntries,
  normalizeForeignAssetMetadataEntries,
} from "./entries";
import { mergeForeignAssets } from "./merge";

vi.mock("next-common/utils/consts/foreignAssets", () => ({
  foreignAssetInfo: { known: {} },
}));

const location = { parents: 1, interior: "Here" };
const storageLocation = { hash: "known", toJSON: () => location };
const key = { args: [storageLocation] };

it("keeps the original location codec for account subscriptions", () => {
  const metadata = {
    name: { toHuman: () => "Token" },
    symbol: { toHuman: () => "TKN" },
    decimals: { toNumber: () => 18 },
    isFrozen: { toJSON: () => false },
  };
  const result = normalizeForeignAssetMetadataEntries([
    [{ args: [{}] }, metadata],
    [key, metadata],
  ]);
  expect(result).toEqual([
    {
      assetId: "known",
      location,
      storageLocation,
      name: "Token",
      symbol: "TKN",
      decimals: 18,
      isFrozen: false,
    },
  ]);
  expect(result[0].storageLocation).toBe(storageLocation);
});

it("skips absent assets and preserves large supply and minimum balances", () => {
  const fields = {
    owner: "owner",
    issuer: "issuer",
    admin: "admin",
    freezer: "freezer",
    supply: "99999999999999999999",
    status: "Live",
    isSufficient: true,
    minBalance: "1000000000000000000",
  };
  const detail = Object.fromEntries(
    Object.entries(fields).map(([name, value]) => [
      name,
      { toJSON: () => value },
    ]),
  );
  const some = {
    isSome: true,
    unwrap: () => ({ ...detail, accounts: { toNumber: () => 4 } }),
  };
  expect(
    normalizeForeignAssetDetailEntries([
      [key, { isSome: false }],
      [{ args: [] }, some],
      [key, some],
    ]),
  ).toEqual([{ assetId: "known", location, accounts: 4, ...fields }]);
});

it("merges by ID without dropping unmatched rows or mutating metadata", () => {
  const original = Object.freeze({
    assetId: "known",
    symbol: "ZZZ",
    storageLocation,
  });
  const merged = mergeForeignAssets(
    [
      { assetId: "b", symbol: "ABC" },
      original,
      { assetId: "a", symbol: "abc" },
      { assetId: "c", symbol: "DEF" },
    ],
    [{ assetId: "0" }, { assetId: "known", accounts: 5 }],
  );
  expect(merged.map(({ assetId }) => assetId)).toEqual([
    "known",
    "a",
    "b",
    "c",
    "0",
  ]);
  expect(merged[0]).toEqual({ ...original, accounts: 5 });
  expect(merged[0].storageLocation).toBe(storageLocation);
});

it("distinguishes incomplete reads from two empty lists", () => {
  expect(mergeForeignAssets([], undefined)).toBeUndefined();
  expect(mergeForeignAssets(undefined, [])).toBeUndefined();
  expect(mergeForeignAssets([], [])).toEqual([]);
});
