// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { querySystemAccountBalanceWithPapi as readAccount } from "next-common/utils/hooks/useAddressBalance";
import {
  useBountiesTotalBalance,
  useQueryBounties,
} from "./useQueryBountiesData";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/hooks/useAddressBalance", () => ({
  querySystemAccountBalanceWithPapi: vi.fn(),
}));

let root, renders;
const list = [{ index: 0 }];
const empty = { balance: "0", isLoading: false };
const failed = { balance: null, isLoading: false };

function api(getEntries) {
  return { query: { Bounties: { Bounties: { getEntries } } } };
}

function entries(...statuses) {
  return statuses.map((type, index) => ({
    keyArgs: [index],
    value: { status: { type } },
  }));
}

function detail(value, address) {
  return { result: { onchainData: { meta: { value }, address } } };
}

function Bounties({ papi }) {
  const { bounties, bountiesCount, isLoading } = useQueryBounties(papi);
  const total = useBountiesTotalBalance(bounties, papi);
  renders.push({
    ...total,
    bountiesCount,
    isLoading: isLoading || total.isLoading,
  });
  return null;
}

function Balance({ papi, items }) {
  renders.push(useBountiesTotalBalance(items, papi));
  return null;
}

async function render(element) {
  renders = [];
  await act(async () => root.render(element));
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("settles a filtered empty list without fetching details", async () => {
  const papi = api(async () => entries("Proposed", "PendingPayout"));
  expect(await render(<Bounties papi={papi} />)).toEqual({
    ...empty,
    bountiesCount: 0,
  });
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("clears a previous total immediately when the list becomes empty", async () => {
  const papi = api();
  backendApi.fetch.mockResolvedValue(detail(9));
  expect(await render(<Balance papi={papi} items={list} />)).toEqual({
    balance: "9",
    isLoading: false,
  });
  await render(<Balance papi={papi} items={[]} />);
  expect(renders[0]).toEqual(empty);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("ignores an obsolete account failure and skips RPCs for details arriving after unmount", async () => {
  const stale = Promise.withResolvers();
  const late = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce(detail(3, "account"))
    .mockResolvedValueOnce(detail(7))
    .mockReturnValueOnce(late.promise);
  readAccount.mockReturnValueOnce(stale.promise);
  await render(<Balance papi={api()} items={list} />);
  await render(<Balance papi={api()} items={list} />);
  await act(async () => stale.reject(Error("offline")));
  expect(renders.at(-1)).toEqual({ balance: "7", isLoading: false });
  await render(<Balance papi={api()} items={list} />);
  await render(null);
  await act(async () => late.resolve(detail(8, "late")));
  expect(readAccount).toHaveBeenCalledOnce();
});

it("uses live balances before metadata, preserving zero, index 0 and large amounts", async () => {
  const papi = api(async () =>
    entries("Funded", "Active", "CuratorProposed", "Approved"),
  );
  backendApi.fetch
    .mockResolvedValueOnce(detail(99, "account"))
    .mockResolvedValueOnce(detail(0))
    .mockResolvedValueOnce(detail("900719925474099312345678"));
  readAccount.mockResolvedValue("3");
  expect(await render(<Bounties papi={papi} />)).toEqual({
    balance: "900719925474099312345681",
    bountiesCount: 3,
    isLoading: false,
  });
  expect(backendApi.fetch).toHaveBeenCalledWith("treasury/bounties/0");
  expect(readAccount).toHaveBeenCalledExactlyOnceWith(papi, "account");
});

it("isolates lists across A -> B -> A and ignores results after unmount", async () => {
  const old = Promise.withResolvers();
  const next = Promise.withResolvers();
  const first = api(
    vi
      .fn()
      .mockResolvedValueOnce(entries("Active"))
      .mockReturnValue(next.promise),
  );
  const second = api(() => old.promise);
  backendApi.fetch.mockResolvedValue(detail(7, "account"));
  readAccount.mockResolvedValue("7");
  await render(<Bounties papi={first} />);
  await render(<Bounties papi={second} />);
  expect(renders[0].isLoading).toBe(true);
  expect(readAccount).toHaveBeenCalledOnce();
  await render(<Bounties papi={first} />);
  await act(async () => old.resolve(entries("Active")));
  expect(
    renders.every((state) => state.isLoading && !state.bountiesCount),
  ).toBe(true);
  await render(null);
  await act(async () => next.resolve(entries("Funded")));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("discards stale balances on list changes, including a return to the same list", async () => {
  const papi = api();
  const old = Promise.withResolvers();
  const next = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce(detail(8))
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(next.promise);
  await render(<Balance papi={papi} items={list} />);
  await render(<Balance papi={papi} items={[{ index: 1 }]} />);
  expect(renders[0].isLoading).toBe(true);
  await render(<Balance papi={papi} items={list} />);
  await act(async () => old.resolve(detail(6)));
  expect(renders.every((state) => state.isLoading && !state.balance)).toBe(
    true,
  );
  await act(async () => next.resolve(detail(0)));
  expect(renders.at(-1)).toEqual(empty);
});

it("settles a failed list without querying details and recovers on reconnect", async () => {
  const papi = api(
    vi.fn().mockRejectedValueOnce(Error("offline")).mockResolvedValue([]),
  );
  expect(await render(<Bounties papi={papi} />)).toEqual({
    ...failed,
    bountiesCount: null,
  });
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect((await render(<Bounties papi={null} />)).isLoading).toBe(true);
  expect(await render(<Bounties papi={papi} />)).toEqual({
    ...empty,
    bountiesCount: 0,
  });
});

it.each([
  ["API error", { error: { status: 500 } }],
  ["missing metadata", detail(undefined)],
  ["invalid value", detail("NaN")],
  ["failed account", detail(12, "account")],
])(
  "rejects partial totals on %s and accepts a subsequent zero",
  async (_, response) => {
    const papi = api();
    backendApi.fetch
      .mockResolvedValueOnce(detail(10))
      .mockResolvedValueOnce(response)
      .mockResolvedValue(detail(0));
    readAccount.mockRejectedValue(Error("offline"));
    expect(
      await render(<Balance papi={papi} items={[...list, { index: 1 }]} />),
    ).toEqual(failed);
    expect(await render(<Balance papi={papi} items={list} />)).toEqual(empty);
  },
);
