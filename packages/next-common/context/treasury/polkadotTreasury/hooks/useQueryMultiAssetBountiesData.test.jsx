// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import {
  useMultiAssetsBountiesTotalBalance,
  useQueryMultiAssetsBounties,
} from "./useQueryMultiAssetBountiesData";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

function entry(index, type = "Active", id) {
  const asset_kind =
    id == null
      ? undefined
      : {
          type: "V5",
          value: {
            location: { interior: { type: "Here" } },
            asset_id: {
              interior: {
                type: "X2",
                value: [
                  { type: "PalletInstance", value: 50 },
                  { type: "GeneralIndex", value: id },
                ],
              },
            },
          },
        };
  return { keyArgs: [index], value: { status: { type }, asset_kind } };
}

const usdt = entry(0, "Funded", 1984n);
const detail = { result: { onchainData: { address: "account" } } };
const readAsset = vi.fn();
const readNative = vi.fn();
const hasPallet = () => true;
const empty = { count: 0, totalByAsset: {}, isLoading: false };
const pending = { count: null, totalByAsset: null, isLoading: true };
let root, renders;

function api(getEntries) {
  return {
    query: {
      MultiAssetBounties: { Bounties: { getEntries } },
      Assets: { Account: { getValue: readAsset } },
      System: { Account: { getValue: readNative } },
    },
  };
}

function Bounties({ papi, checkPallet = hasPallet, decimals = 10 }) {
  const list = useQueryMultiAssetsBounties(papi, checkPallet);
  const total = useMultiAssetsBountiesTotalBalance(
    list.bounties,
    papi,
    decimals,
    "DOT",
  );
  renders.push({
    count: list.bountiesCount,
    totalByAsset: total.totalByAsset,
    isLoading: list.isLoading || total.isLoading,
  });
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
  backendApi.fetch.mockResolvedValue(detail);
  readAsset.mockResolvedValue({ balance: 7n });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("sums live balances by asset for just the active statuses, including index zero", async () => {
  const papi = api(async () => [
    usdt,
    entry(1, "FundingAttempted", 1337n),
    entry(2),
    entry(3, "Active", 1984n),
    entry(4, "CuratorProposed"),
    entry(5, "PayoutAttempted"),
  ]);
  readAsset
    .mockResolvedValueOnce({ balance: 900719925474099312345678n })
    .mockResolvedValueOnce(undefined);
  readNative.mockResolvedValue({ data: { free: 2n, reserved: 3n } });
  const { count, totalByAsset, isLoading } = await render(
    <Bounties papi={papi} />,
  );
  expect(count).toBe(4);
  expect(isLoading).toBe(false);
  expect(backendApi.fetch).toHaveBeenCalledWith(
    "treasury/multi-asset-bounties/0",
  );
  expect(readAsset).toHaveBeenCalledWith(1984, "account");
  expect(readAsset).toHaveBeenCalledWith(1337, "account");
  expect(readNative).toHaveBeenCalledExactlyOnceWith("account");
  expect(totalByAsset.USDT.decimals).toBe(6);
  expect(totalByAsset.USDT.total.toFixed()).toBe("900719925474099312345685");
  expect(totalByAsset.USDC.total.toFixed()).toBe("0");
  expect(totalByAsset.DOT.total.toFixed()).toBe("5");
});

it("settles absent storage and filtered lists as empty without fetching details", async () => {
  const getEntries = vi.fn(async () => [entry(0, "RefundAttempted")]);
  const papi = api(getEntries);
  const missing = vi.fn(() => false);
  expect(await render(<Bounties papi={papi} checkPallet={missing} />)).toEqual(
    empty,
  );
  expect(missing).toHaveBeenCalledWith("MultiAssetBounties", "Bounties");
  expect(getEntries).not.toHaveBeenCalled();
  expect(await render(<Bounties papi={papi} />)).toEqual(empty);
  expect(getEntries).toHaveBeenCalledOnce();
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("settles a rejected list as unavailable and recovers after disconnect", async () => {
  const papi = api(
    vi.fn().mockRejectedValueOnce(Error("offline")).mockResolvedValue([]),
  );
  expect(await render(<Bounties papi={papi} />)).toEqual({
    ...pending,
    isLoading: false,
  });
  expect(await render(<Bounties papi={null} />)).toEqual(pending);
  expect(await render(<Bounties papi={papi} />)).toEqual(empty);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("hides old amounts immediately and ignores late lists across A -> B -> A", async () => {
  const late = Promise.withResolvers();
  const next = Promise.withResolvers();
  const papi = api(
    vi.fn().mockResolvedValueOnce([usdt]).mockReturnValue(next.promise),
  );
  await render(<Bounties papi={papi} />);
  await render(<Bounties papi={api(() => late.promise)} />);
  expect(renders[0]).toEqual(pending);
  await render(<Bounties papi={papi} />);
  await act(async () => late.resolve([usdt]));
  expect(renders.at(-1)).toEqual(pending);
  await render(null);
  await act(async () => next.resolve([usdt]));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it("never starts account reads for replaced or unmounted details", async () => {
  const old = Promise.withResolvers();
  const late = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(late.promise);
  const papi = api(async () => [usdt]);
  await render(<Bounties papi={papi} />);
  await render(<Bounties papi={papi} decimals={12} />);
  await act(async () => old.resolve(detail));
  await render(null);
  await act(async () => late.resolve(detail));
  expect(readAsset).not.toHaveBeenCalled();
});

it("ignores old account results after a new zero balance", async () => {
  const old = Promise.withResolvers();
  readAsset.mockReturnValueOnce(old.promise).mockResolvedValue({ balance: 0n });
  await render(<Bounties papi={api(async () => [usdt])} />);
  await render(<Bounties papi={api(async () => [usdt])} />);
  await act(async () => old.resolve({ balance: 8n }));
  expect(renders.at(-1).totalByAsset.USDT.total.toFixed()).toBe("0");
});

it.each([
  ["missing index", entry(undefined)],
  ["unknown asset", entry(1, "Active", 9999n)],
])("rejects a bounty with %s before reading accounts", async (_, invalid) => {
  const papi = api(async () => [usdt, invalid]);
  expect(await render(<Bounties papi={papi} />)).toEqual({
    count: 2,
    totalByAsset: null,
    isLoading: false,
  });
  expect(readNative).not.toHaveBeenCalled();
  expect(readAsset).not.toHaveBeenCalled();
});

it.each([
  ["backend error", backendApi.fetch, { error: { status: 500 } }],
  [
    "error with stale data",
    backendApi.fetch,
    { ...detail, error: { status: 500 } },
  ],
  [
    "missing address",
    backendApi.fetch,
    { result: { onchainData: { meta: { value: 1 } } } },
  ],
  ["rejected detail", backendApi.fetch, Error("offline")],
  ["rejected account", readAsset, Error("offline")],
  ["missing balance", readAsset, {}],
  ["invalid balance", readAsset, { balance: "NaN" }],
  ["fractional balance", readAsset, { balance: "1.5" }],
  ["unsafe number", readAsset, { balance: Number.MAX_SAFE_INTEGER + 1 }],
  ["partial native account", readNative, { data: { free: 1n } }],
  ["negative reserved", readNative, { data: { free: 5n, reserved: -1n } }],
])(
  "withholds all totals on %s while keeping the count",
  async (_, read, response) => {
    readNative.mockResolvedValue({ data: { free: 1n, reserved: 0n } });
    if (response instanceof Error) read.mockRejectedValueOnce(response);
    else read.mockResolvedValueOnce(response);
    expect(
      await render(<Bounties papi={api(async () => [usdt, entry(1)])} />),
    ).toEqual({ count: 2, totalByAsset: null, isLoading: false });
  },
);
