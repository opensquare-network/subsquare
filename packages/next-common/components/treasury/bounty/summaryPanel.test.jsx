// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { useBountiesSummary } from "next-common/hooks/treasury/bounty/useBountiesSummary";
import BountiesSummaryPanel from "./summaryPanel";

let root, container, api, activeBounties, connectionError, renders;
const checkPallet = vi.fn();
vi.mock("next-common/context/papi", () => ({
  useContextPapiApi: () => api,
  useContextPapi: () => ({ api, checkPallet, connectionError }),
}));
vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ activeBounties }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ symbol: "DOT", decimals: 10 }),
}));
vi.mock("next-common/utils", () => ({ toPrecision: String }));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/valueDisplay", () => ({ default: vi.fn() }));
vi.mock("next-common/components/icons/fieldLoading", () => ({
  default: () => "loading",
}));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ isLoading, children }) => (isLoading ? "loading" : children),
}));
vi.mock("next-common/components/summary/treasurySummary", () => ({
  TreasurySummaryWithPapi: () => "treasury",
}));
vi.mock("next-common/components/summary/treasurySummary/priceDisplay", () => ({
  default: ({ value }) => `[${value.toFixed()}]`,
}));

function client(...indices) {
  const getEntries = vi
    .fn()
    .mockResolvedValue(indices.map((id) => ({ keyArgs: [id] })));
  const getValue = vi.fn();
  return {
    query: {
      Bounties: { Bounties: { getEntries } },
      System: { Account: { getValue } },
    },
  };
}

function card(bountyIndex, state, value, address) {
  return { bountyIndex, state, onchainData: { value, address } };
}

function Probe() {
  renders.push(useBountiesSummary());
  return null;
}

async function render(element = <BountiesSummaryPanel />) {
  renders = [];
  await act(async () => root.render(element));
  return container.textContent;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  container = document.createElement("div");
  root = createRoot(container);
  api = client(0);
  activeBounties = [];
  connectionError = null;
  checkPallet.mockReturnValue(true);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const empty = "[0]Active·0·[0]Funded·0·[0]Proposed·0·[0]";

it("settles an empty list without querying cards or balances", async () => {
  api = client();
  expect(await render()).toBe(empty);
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(api.query.System.Account.getValue).not.toHaveBeenCalled();
});

it("uses SSR cards and free balances, displays Proposed separately and counts zero Approved", async () => {
  api = client(0, 1, 2, 3, 4);
  activeBounties = [
    card(0, "Active", 99, "live"),
    card(1, "Funded", "900719925474099312345678"),
    card(2, "Proposed", 8),
    card(3, "Approved", 0),
    card(4, "PendingPayout", 120),
    card(5, "Active", 1),
  ];
  const read = api.query.System.Account.getValue;
  read.mockResolvedValue({ data: { free: 3n, reserved: 7n } });
  expect(await render()).toBe(
    "[900719925474099312345681]Active·1·[3]Funded·1·[900719925474099312345678]Proposed·1·[8]Approved·1·[0]",
  );
  expect(read).toHaveBeenCalledExactlyOnceWith("live");
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("fetches only missing or incomplete cards and never substitutes a face value for a zero account", async () => {
  api = client(0, 1, 2, 3);
  activeBounties = [
    card(0, "Active", undefined, "live"),
    card(1, "Funded"),
    card(2, undefined, 40),
  ];
  api.query.System.Account.getValue.mockResolvedValue({ data: { free: 0n } });
  backendApi.fetch
    .mockResolvedValueOnce({ result: card(1, "Funded", 6) })
    .mockResolvedValueOnce({ result: card(2, "Approved", 4) })
    .mockResolvedValueOnce({ result: card(3, "Proposed", 3) });
  expect(await render()).toBe(
    "[10]Active·1·[0]Funded·1·[6]Proposed·1·[3]Approved·1·[4]",
  );
  expect(backendApi.fetch.mock.calls).toEqual(
    [1, 2, 3].map((id) => [`treasury/bounties/${id}`]),
  );
});

it("keeps a missing cards prop stable while waiting for the fallback and account", async () => {
  activeBounties = undefined;
  const detail = Promise.withResolvers();
  const balance = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(detail.promise);
  api.query.System.Account.getValue.mockReturnValueOnce(balance.promise);
  await render(<Probe />);
  expect(renders.at(-1).isLoading).toBe(true);
  await act(async () =>
    detail.resolve({ result: card(0, "Active", 2, "live") }),
  );
  expect(renders.at(-1).isLoading).toBe(true);
  await act(async () => balance.resolve({ data: { free: 7n } }));
  expect(renders.at(-1).totalBalance.toFixed()).toBe("7");
  expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
    "treasury/bounties/0",
  );
});

it("distinguishes a pending connection, failure, missing pallet and recovery", async () => {
  api = null;
  expect(await render()).toBe("loading");
  connectionError = Error("offline");
  expect(await render()).toBe("-");
  connectionError = null;
  api = client();
  checkPallet.mockReturnValueOnce(false);
  expect(await render()).toBe("treasury");
  expect(api.query.Bounties.Bounties.getEntries).not.toHaveBeenCalled();
  expect(await render()).toBe(empty);
});

it.each([
  [
    "failed list",
    () =>
      api.query.Bounties.Bounties.getEntries.mockRejectedValue(Error("list")),
  ],
  [
    "missing index",
    () => api.query.Bounties.Bounties.getEntries.mockResolvedValue([{}]),
  ],
  ["failed detail", () => backendApi.fetch.mockRejectedValue(Error("detail"))],
  ["API error", () => backendApi.fetch.mockResolvedValue({ error: "offline" })],
  [
    "missing state",
    () => backendApi.fetch.mockResolvedValue({ result: card(0, undefined, 2) }),
  ],
  [
    "missing amount",
    () =>
      backendApi.fetch.mockResolvedValue({ result: card(0, "Active", null) }),
  ],
  [
    "invalid amount",
    () =>
      backendApi.fetch.mockResolvedValue({ result: card(0, "Active", "NaN") }),
  ],
  [
    "missing free",
    () =>
      api.query.System.Account.getValue.mockResolvedValue({
        data: { reserved: 3n },
      }),
  ],
  [
    "failed account",
    () => api.query.System.Account.getValue.mockRejectedValue(Error("account")),
  ],
])("shows no partial total on %s", async (_, fail) => {
  api = client(0, 1);
  activeBounties = [card(1, "Funded", 5)];
  backendApi.fetch.mockResolvedValue({ result: card(0, "Active", 20, "live") });
  fail();
  expect(await render()).toBe("-");
});

it("isolates list requests on A → B → A before effects run and ignores late entries", async () => {
  const first = api;
  const old = Promise.withResolvers();
  const next = Promise.withResolvers();
  activeBounties = [card(0, "Active", 12)];
  await render(<Probe />);
  expect(renders.at(-1).totalBalance.toFixed()).toBe("12");
  api = client();
  api.query.Bounties.Bounties.getEntries.mockReturnValueOnce(old.promise);
  await render(<Probe />);
  expect(renders[0].isLoading).toBe(true);
  api = first;
  api.query.Bounties.Bounties.getEntries.mockReturnValueOnce(next.promise);
  await render(<Probe />);
  await act(async () => old.resolve([{ keyArgs: [7] }]));
  expect(renders.every((r) => r.isLoading && r.totalBalance == null)).toBe(
    true,
  );
  expect(backendApi.fetch).not.toHaveBeenCalled();
  await act(async () => next.resolve([]));
  expect(renders.at(-1).totalBalance.toFixed()).toBe("0");
});

it("drops old balances across repeated cards and skips account reads after unmount", async () => {
  const cards = [card(0, "Active", 5, "live")];
  const old = Promise.withResolvers();
  const late = Promise.withResolvers();
  const read = api.query.System.Account.getValue;
  read
    .mockResolvedValueOnce({ data: { free: 1n } })
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce({ data: { free: 2n } });
  activeBounties = cards;
  expect(await render()).toContain("[1]");
  activeBounties = [card(0, "Funded", 3, "other")];
  expect(await render()).toBe("loading");
  activeBounties = cards;
  expect(await render()).toContain("[2]");
  await act(async () => old.reject(Error("offline")));
  expect(container.textContent).toContain("[2]");
  backendApi.fetch.mockReturnValueOnce(late.promise);
  activeBounties = [];
  await render();
  await render(null);
  await act(async () => late.resolve({ result: card(0, "Funded", 0, "late") }));
  expect(read).toHaveBeenCalledTimes(3);
  expect(api.query.Bounties.Bounties.getEntries).toHaveBeenCalledOnce();
});

it("discards a late detail success on the same client and recovers from an account error", async () => {
  const late = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(late.promise);
  expect(await render()).toBe("loading");
  const read = api.query.System.Account.getValue;
  read.mockRejectedValueOnce(Error("offline"));
  activeBounties = [card(0, "Funded", 10, "current")];
  expect(await render()).toBe("-");
  activeBounties = [card(0, "Funded", 0)];
  expect(await render()).toBe("[0]Active·0·[0]Funded·1·[0]Proposed·0·[0]");
  await act(async () => late.resolve({ result: card(0, "Active", 0, "old") }));
  expect(read).toHaveBeenCalledExactlyOnceWith("current");
  expect(container.textContent).toContain("Funded·1·[0]");
});
