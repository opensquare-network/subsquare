import { afterEach, expect, it, vi } from "vitest";
import { calculateMultiAssetBountiesSummary } from "./summary";

afterEach(() => vi.unstubAllEnvs());

it("keeps native KSM and cross-chain DOT separate with their respective precisions", () => {
  vi.stubEnv("NEXT_PUBLIC_CHAIN", "kusama");
  const assetKind = {
    v4: {
      location: { interior: { x1: [{ parachain: 1000 }] } },
      assetId: {
        parents: 2,
        interior: { x1: [{ globalConsensus: { polkadot: null } }] },
      },
    },
  };
  const { active } = calculateMultiAssetBountiesSummary(
    [
      { state: "Active", onchainData: { value: "1000000000000" } },
      {
        state: "Active",
        onchainData: { assetKind, value: "9007199254740993000001" },
      },
      { state: "Active", onchainData: { assetKind, value: 9n } },
    ],
    12,
    "KSM",
  );
  expect(active.count).toBe(3);
  expect(
    active.assets.map(({ symbol, decimals, total }) => [
      symbol,
      decimals,
      total.toFixed(),
    ]),
  ).toEqual([
    ["KSM", 12, "1000000000000"],
    ["DOT", 10, "9007199254740993000010"],
  ]);
});

it("ignores non-summary statuses even when they have no amount", () => {
  const summary = calculateMultiAssetBountiesSummary(
    [
      { state: "CuratorUnassigned" },
      { state: "FundingAttempted" },
      { state: "Awarded" },
    ],
    10,
    "DOT",
  );
  expect(summary).toEqual({
    approved: { count: 0, assets: [] },
    active: { count: 0, assets: [] },
  });
});

it.each([null, "", "1.1", Infinity, Number.MAX_SAFE_INTEGER + 1])(
  "rejects invalid base units %s",
  (value) => {
    const { active } = calculateMultiAssetBountiesSummary(
      [
        { state: "Active", onchainData: { value } },
        { state: "Active", onchainData: { value: 10 } },
      ],
      10,
      "DOT",
    );
    expect(active).toEqual({ count: 2, assets: null });
  },
);
