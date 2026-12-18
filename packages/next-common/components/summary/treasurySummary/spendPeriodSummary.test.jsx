// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useSpendPeriodSummary from "./useSpendPeriodSummary";
import useSpendPeriodSummaryWithPapi from "./useSpendPeriodSummaryWithPapi";

let api, height, blockTime, pallet, root, summary;
vi.mock("next-common/utils", async () => {
  const { formatTimeDuration } = await import(
    "next-common/utils/viewfuncs/formatTimeDuration"
  );
  return {
    estimateBlocksTime: (blocks, ms) =>
      formatTimeDuration(blocks * ms, { withUnitSpace: true }),
  };
});
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: () => api,
}));
vi.mock("next-common/context/papi", () => ({
  useContextPapiApi: () => api,
  useContextPapi: () => ({
    checkPallet: (name, key) => !!api?.query?.[name]?.[key],
  }),
}));
vi.mock("next-common/context/treasury", () => ({
  useTreasuryPallet: () => pallet,
  useTreasuryPapiPallet: () =>
    pallet === "treasury" ? "Treasury" : "CommunityTreasury",
}));
vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({
  default: () => height,
}));
vi.mock("react-redux", () => ({ useSelector: () => blockTime }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));

function connection(last = 103, period = 10) {
  const read = vi.fn(async () => last);
  const constant = vi.fn(async () => period);
  return {
    read,
    constant,
    consts: {
      treasury: { spendPeriod: { toNumber: () => period } },
      communityTreasury: { spendPeriod: { toNumber: () => 20 } },
    },
    constants: {
      Treasury: { SpendPeriod: constant },
      CommunityTreasury: { SpendPeriod: async () => 20 },
    },
    query: {
      treasury: { lastSpendPeriod: read },
      Treasury: { LastSpendPeriod: { getValue: read } },
      communityTreasury: { lastSpendPeriod: async () => 104 },
      CommunityTreasury: { LastSpendPeriod: { getValue: async () => 104 } },
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = connection();
  height = 108;
  blockTime = 6000;
  pallet = "treasury";
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

for (const useSummary of [
  useSpendPeriodSummary,
  useSpendPeriodSummaryWithPapi,
]) {
  function Probe() {
    summary = useSummary();
    return null;
  }
  async function render() {
    await act(async () => root.render(<Probe />));
  }

  it(`${useSummary.name} matches finalized Polkadot and Kusama Asset Hub samples`, async () => {
    // Polkadot Asset Hub #24570795, using its relay parent height.
    height = 34365557;
    api = connection(34214400, 345600);
    await render();
    expect(summary.progress).toBeCloseTo(43.737558, 6);
    expect(summary.spendPeriod).toEqual(["13", "d", "12", "hrs"]);
    expect(summary.totalPeriod).toEqual(["/", "24", "d"]);

    // Kusama Asset Hub #25213556.
    height = 36570354;
    api = connection(36547200, 86400);
    await render();
    expect(summary.progress).toBeCloseTo(26.798611, 6);
    expect(summary.spendPeriod).toEqual(["4", "d", "9", "hrs"]);
    expect(summary.totalPeriod).toEqual(["/", "6", "d"]);
  });

  it(`${useSummary.name} resets at the boundary and rolls over without another RPC`, async () => {
    await render();
    expect(summary).toEqual({
      progress: 50,
      spendPeriod: ["30", "s"],
      totalPeriod: ["/", "1", "min"],
    });
    height = 113;
    await render();
    expect(summary).toEqual({
      progress: 0,
      spendPeriod: ["1", "min"],
      totalPeriod: ["/", "1", "min"],
    });
    height = 135;
    await render();
    expect(summary.progress).toBe(20);
    expect(api.read).toHaveBeenCalledOnce();
  });

  it(`${useSummary.name} shows a full period at the recorded start and supports missing storage`, async () => {
    height = 103;
    await render();
    expect(summary.progress).toBe(0);
    api = connection();
    api.query = {};
    await render();
    expect(summary.progress).toBe(30);
    height = 110;
    await render();
    expect(summary.progress).toBe(0);
  });

  it(`${useSummary.name} clears stale estimates for missing inputs and a disconnected API`, async () => {
    await render();
    for (const invalid of [null, undefined, 0, 102]) {
      height = invalid;
      await render();
      expect(summary).toEqual({});
    }
    height = 108;
    blockTime = 0;
    await render();
    expect(summary).toEqual({});
    blockTime = 6000;
    await render();
    expect(summary.progress).toBe(50);
    api = null;
    await render();
    expect(summary).toEqual({});
  });

  it(`${useSummary.name} ignores old lookups after endpoint and pallet changes`, async () => {
    const old = Promise.withResolvers();
    api = connection(old.promise);
    await render();
    expect(summary).toEqual({});
    const current = Promise.withResolvers();
    api = connection(current.promise);
    await render();
    await act(async () => old.resolve(100));
    expect(summary).toEqual({});
    pallet = "communityTreasury";
    await render();
    await act(async () => current.resolve(107));
    expect(summary.progress).toBe(20);
  });

  it(`${useSummary.name} distinguishes unavailable storage from a failed lookup`, async () => {
    api = connection(null);
    await render();
    expect(summary.progress).toBe(80);
    api = connection();
    api.read.mockRejectedValueOnce(Error("RPC failure"));
    await render();
    expect(summary).toEqual({});
    api = connection(0, 0);
    await render();
    expect(summary).toEqual({});
    api = connection(0);
    await render();
    expect(summary.progress).toBe(80);
  });
}

it("ignores a late PAPI constant and drops the old period when the new read fails", async () => {
  function Probe() {
    summary = useSpendPeriodSummaryWithPapi();
    return null;
  }
  const old = Promise.withResolvers();
  api = connection(103, old.promise);
  await act(async () => root.render(<Probe />));
  api = connection();
  await act(async () => root.render(<Probe />));
  await act(async () => old.resolve(20));
  expect(summary.progress).toBe(50);
  api = connection();
  api.constant.mockRejectedValueOnce(Error("disconnected"));
  await act(async () => root.render(<Probe />));
  expect(summary).toEqual({});
});
