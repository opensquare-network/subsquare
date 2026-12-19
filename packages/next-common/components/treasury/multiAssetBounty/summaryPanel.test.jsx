// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import SummaryPanel from "./summaryPanel";

let root, container, api, chain, cards, connectionError, supported;
const getEntries = vi.fn();
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/estimateBlocksTimeV2", () => ({}));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({
    api,
    connectionError,
    checkPallet: () => supported,
  }),
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () => ({ symbol: "DOT", decimals: 10 }),
}));
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ activeBounties: cards }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ title, children }) => (
    <section>
      {title}
      {children}
    </section>
  ),
}));
vi.mock("next-common/components/tooltip", () => ({ default: () => null }));
vi.mock("next-common/components/icons/fieldLoading", () => ({
  default: () => "loading",
}));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ isLoading, children }) => (isLoading ? "loading" : children),
}));
vi.mock(
  "next-common/components/summary/polkadotTreasurySummary/common/tokenSymbolAsset",
  () => ({
    default: ({ amount, symbol }) => ` ${amount} ${symbol}`,
  }),
);
vi.mock(
  "next-common/components/summary/polkadotTreasurySummary/common/nativeTokenSymbolAsset",
  () => ({
    default: ({ free }) => ` ${free} native`,
  }),
);

function bounty(bountyIndex, state, value, generalIndex) {
  const assetKind = generalIndex && {
    v5: {
      location: { interior: "here" },
      assetId: { interior: { x2: [{ palletInstance: 50 }, { generalIndex }] } },
    },
  };
  return { bountyIndex, state, onchainData: { value, assetKind } };
}

function entries(...indexes) {
  return indexes.map((index) => ({ keyArgs: [index] }));
}

function rows() {
  return Array.from(
    container.querySelectorAll("section"),
    (row) => row.textContent,
  );
}

async function render() {
  await act(async () => root.render(<SummaryPanel />));
  return rows();
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  api = { query: { MultiAssetBounties: { Bounties: { getEntries } } } };
  chain = "polkadot";
  cards = [];
  connectionError = null;
  supported = true;
  getEntries.mockResolvedValue(entries(0));
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const empty = ["Approved Bounties0", "Active Bounties0"];
const unavailable = ["Approved Bounties-", "Active Bounties-"];

it("reuses SSR cards and merges mixed assets in Created then Funded order", async () => {
  getEntries.mockResolvedValue(entries(0, 1, 2, 3, 4, 5));
  cards = [
    bounty(0, "Funded", "123456789012345678901"),
    bounty(1, "Created", "9007199254740993000001", 1984),
    bounty(2, "Created", "1000000", 1337),
    bounty(3, "Funded", "9", 1984),
    bounty(5, "CuratorUnassigned", "123"),
  ];
  backendApi.fetch.mockResolvedValue({
    result: bounty(4, "Active", "21", 1337),
  });
  expect(await render()).toEqual([
    "Approved Bounties4 9007199254740993.00001 USDT 1 USDC 123456789012345678901 native",
    "Active Bounties1 0.000021 USDC",
  ]);
  expect(getEntries).toHaveBeenCalledOnce();
  expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
    "treasury/multi-asset-bounties/4",
  );
});

it("shows confirmed empty counts without reading details", async () => {
  getEntries.mockResolvedValue([]);
  expect(await render()).toEqual(empty);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("shows a real zero amount", async () => {
  cards = [bounty(0, "Active", 0, 1984)];
  expect(await render()).toEqual([empty[0], "Active Bounties1 0 USDT"]);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("keeps the chain symbol fallback for unrecognized asset kinds", async () => {
  cards = [bounty(0, "Created", "15", 9999)];
  expect(await render()).toEqual(["Approved Bounties1 15 native", empty[1]]);
});

it("uses fallback details once without SSR cards, even across rerenders", async () => {
  cards = undefined;
  getEntries.mockResolvedValue(entries(0n));
  backendApi.fetch.mockResolvedValue({ result: bounty(0, "Created", "0") });
  await render();
  expect(await render()).toEqual(["Approved Bounties1 0 native", empty[1]]);
  expect(getEntries).toHaveBeenCalledOnce();
  expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
    "treasury/multi-asset-bounties/0",
  );
});

it("reuses the list when new SSR cards supersede a pending fallback", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  await render();
  cards = [bounty(0, "Created", "2")];
  await render();
  await act(async () => pending.resolve({ result: bounty(0, "Active", "1") }));
  expect(rows()).toEqual(["Approved Bounties1 2 native", empty[1]]);
  expect(getEntries).toHaveBeenCalledOnce();
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("rejects a missing index before reading details", async () => {
  getEntries.mockResolvedValue(entries(undefined));
  backendApi.fetch.mockResolvedValue({ error: "missing" });
  expect(await render()).toEqual(unavailable);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("does not report zero counts for a single missing detail", async () => {
  backendApi.fetch.mockResolvedValue({ error: "unavailable" });
  expect(await render()).toEqual(unavailable);
});

it("hides partial counts and amounts if one detail has no state", async () => {
  getEntries.mockResolvedValue(entries(0, 1));
  cards = [bounty(0, "Active", "100")];
  backendApi.fetch.mockResolvedValue({ result: {} });
  expect(await render()).toEqual(unavailable);
});

it.each([undefined, "bad", "-1"])(
  "keeps known counts but hides incomplete totals for %s",
  async (value) => {
    getEntries.mockResolvedValue(entries(0, 1, 2));
    cards = [
      bounty(0, "Created", "10"),
      bounty(1, "Funded", value),
      bounty(2, "Active", "7"),
    ];
    expect(await render()).toEqual([
      "Approved Bounties2-",
      "Active Bounties1 7 native",
    ]);
  },
);

it("settles a rejected list", async () => {
  getEntries.mockRejectedValue(new Error("offline"));
  expect(await render()).toEqual(unavailable);
});

it("settles a rejected detail", async () => {
  backendApi.fetch.mockRejectedValue(new Error("offline"));
  expect(await render()).toEqual(unavailable);
});

it("distinguishes connecting, connection failure and unsupported storage", async () => {
  const ready = api;
  api = null;
  await render();
  expect(container.textContent).toBe("loading");
  connectionError = new Error("offline");
  expect(await render()).toEqual(unavailable);
  api = ready;
  connectionError = null;
  supported = false;
  await render();
  expect(container.textContent).toBe("");
  expect(getEntries).not.toHaveBeenCalled();
});

it("ignores a late list after switching APIs and skips its fallback reads", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockResolvedValue({ result: bounty(1, "Active", "1") });
  getEntries.mockReturnValueOnce(pending.promise).mockResolvedValue([]);
  await render();
  api = { ...api };
  expect(await render()).toEqual(empty);
  await act(async () => pending.resolve(entries(1)));
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(rows()).toEqual(empty);
});

it("discards a late rejection after unmount", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  await render();
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  await act(async () => root.render(null));
  await act(async () => pending.reject(new Error("offline")));
  expect(container.textContent).toBe("");
});

it("hides stale results and ignores a late detail across chains with the same API", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: bounty(0, "Active", "1") })
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: bounty(0, "Created", "3") });
  expect(await render()).toEqual([empty[0], "Active Bounties1 1 native"]);
  chain = "other";
  await render();
  expect(container.textContent).toBe("loading");
  chain = "polkadot";
  await render();
  await act(async () => pending.resolve({ result: bounty(0, "Active", "2") }));
  expect(rows()).toEqual(["Approved Bounties1 3 native", empty[1]]);
});
