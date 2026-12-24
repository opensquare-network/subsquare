// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useSpendPeriodSummary from "./useSpendPeriodSummary";
import useSpendPeriodSummaryWithPapi, {
  useLastSpendPeriodWithPapi,
} from "./useSpendPeriodSummaryWithPapi";

let api, height, pallet, root, summary;
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: () => api,
}));
vi.mock("next-common/context/papi", () => ({
  useContextPapiApi: () => api,
  useContextPapi: () => ({
    api,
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

function lastSpendPeriod(read) {
  let listener;
  return {
    getValue: vi.fn(() => read()),
    watchValue: vi.fn(() => ({
      subscribe(observer) {
        listener = observer;
        read().then((value) => observer.next({ value }), observer.error);
        return { unsubscribe: vi.fn() };
      },
    })),
    emit: (value) => act(() => listener.next({ value })),
    fail: () => act(() => listener.error(Error("offline"))),
  };
}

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
      Treasury: { LastSpendPeriod: lastSpendPeriod(read) },
      communityTreasury: { lastSpendPeriod: async () => 104 },
      CommunityTreasury: { LastSpendPeriod: lastSpendPeriod(async () => 104) },
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = connection();
  height = 108;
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
    expect(summary).toEqual({
      periodBlocks: 345600,
      elapsedBlocks: 151157,
      remainingBlocks: 194443,
    });

    // Kusama Asset Hub #25213556.
    height = 36570354;
    api = connection(36547200, 86400);
    await render();
    expect(summary).toEqual({
      periodBlocks: 86400,
      elapsedBlocks: 23154,
      remainingBlocks: 63246,
    });
  });

  it(`${useSummary.name} resets at the boundary and rolls over without another RPC`, async () => {
    await render();
    expect(summary).toEqual({
      periodBlocks: 10,
      elapsedBlocks: 5,
      remainingBlocks: 5,
    });
    height = 113;
    await render();
    expect(summary).toEqual({
      periodBlocks: 10,
      elapsedBlocks: 0,
      remainingBlocks: 10,
    });
    height = 135;
    await render();
    expect(summary.elapsedBlocks).toBe(2);
    expect(api.read).toHaveBeenCalledOnce();
  });

  it(`${useSummary.name} shows a full period at the recorded start and supports missing storage`, async () => {
    height = 103;
    await render();
    expect(summary.remainingBlocks).toBe(10);
    api = connection();
    api.query = {};
    await render();
    expect(summary.elapsedBlocks).toBe(3);
    height = 110;
    await render();
    expect(summary.elapsedBlocks).toBe(0);
  });

  it(`${useSummary.name} clears stale estimates for missing inputs and a disconnected API`, async () => {
    await render();
    for (const invalid of [null, undefined, 0, 102]) {
      height = invalid;
      await render();
      expect(summary).toEqual({});
    }
    height = 108;
    await render();
    expect(summary.remainingBlocks).toBe(5);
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
    expect(summary).toEqual({
      periodBlocks: 20,
      elapsedBlocks: 4,
      remainingBlocks: 16,
    });
  });

  it(`${useSummary.name} distinguishes unavailable storage from a failed lookup`, async () => {
    api = connection(null);
    await render();
    expect(summary.elapsedBlocks).toBe(8);
    api = connection();
    api.read.mockRejectedValueOnce(Error("RPC failure"));
    await render();
    expect(summary).toEqual({});
    api = connection(0, 0);
    await render();
    expect(summary).toEqual({});
    api = connection(0);
    await render();
    expect(summary.elapsedBlocks).toBe(8);
  });
}

it("shares the best spend period, follows rollbacks and keeps the burn snapshot independent", async () => {
  const storage = api.query.Treasury.LastSpendPeriod;
  storage.getValue.mockResolvedValue(100);
  let burnStart;
  function Countdown() {
    summary = useSpendPeriodSummaryWithPapi();
    return null;
  }
  function Burn() {
    burnStart = useLastSpendPeriodWithPapi(api);
    return null;
  }
  await act(async () =>
    root.render(
      <>
        <Countdown />
        <Countdown />
        <Burn />
      </>,
    ),
  );
  expect(summary.elapsedBlocks).toBe(5);
  expect(storage.watchValue).toHaveBeenCalledExactlyOnceWith({ at: "best" });
  storage.emit(108);
  expect(summary.elapsedBlocks).toBe(0);
  storage.emit(103);
  expect(summary.elapsedBlocks).toBe(5);
  storage.emit(undefined);
  expect(summary.elapsedBlocks).toBe(8);
  storage.fail();
  expect(summary).toEqual({});
  expect(storage.getValue).toHaveBeenCalledExactlyOnceWith();
  expect(burnStart).toBe("100");
});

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
  expect(summary.periodBlocks).toBe(10);
  api = connection();
  api.constant.mockRejectedValueOnce(Error("disconnected"));
  await act(async () => root.render(<Probe />));
  expect(summary).toEqual({});
});
