// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SubscribedAssetsList from "./subscribedAssetsList";
import SubscribedForeignAssetsList from "./subscribedForeignAssetsList";

const known = [{ assetId: 8 }, { assetId: 42 }, { assetId: 4 }];
const setCount = vi.fn();
const table = vi.fn(() => null);
const ordinary = vi.fn();
const foreign = vi.fn();
const api = {
  query: {
    assets: { account: { multi: ordinary } },
    foreignAssets: { account: { multi: foreign } },
  },
};
let root, metadata;

vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("./known", () => ({ useKnownAssetHubAssets: () => known }));
vi.mock("next-common/utils/consts/foreignAssets", () => ({
  foreignAssetInfo: { B: {}, unknown: {}, A: {} },
}));
vi.mock("./context/assetMetadata", () => ({ default: () => metadata }));
vi.mock("./context/foreignAssetMetadata", () => ({ default: () => metadata }));
vi.mock("./context/assetHubTabsProvider", () => ({
  useTotalCounts: () => [{}, setCount],
}));
vi.mock("./dynamicAssetsTable", () => ({ default: (props) => table(props) }));
vi.mock("./dynamicForeignAssetsTable", () => ({
  default: (props) => table(props),
}));

const account = (balance, isFrozen = false) => ({
  unwrap: () => ({ balance, status: { isFrozen } }),
});
const latest = () => table.mock.calls.at(-1)[0];
const large = 123456789012345678901234567890n;

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  ordinary.mockResolvedValue(vi.fn());
  foreign.mockResolvedValue(vi.fn());
});
afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

it("orders subscription keys before matching balances and counts only positive holdings", async () => {
  const data = Object.freeze(
    [10, 4, 2, 8, 1, 3].map((assetId) => Object.freeze({ assetId })),
  );
  metadata = { data, loading: false };
  await act(async () => root.render(<SubscribedAssetsList address="alice" />));
  expect(latest()).toMatchObject({ assets: [], loading: true });
  expect(setCount).not.toHaveBeenCalled();
  const [keys, update] = ordinary.mock.calls[0];
  expect(keys).toEqual([8, 4, 10, 2, 1, 3].map((id) => [id, "alice"]));
  act(() =>
    update([
      account(large),
      { isNone: true },
      null,
      account(0n),
      account(5n, true),
      account("0x00"),
    ]),
  );
  expect(latest()).toMatchObject({ loading: false });
  expect(latest().assets).toEqual([
    { assetId: 8, balance: String(large), transferrable: String(large) },
    { assetId: 1, balance: "5", transferrable: "0" },
  ]);
  expect(setCount).toHaveBeenLastCalledWith("assets", 2);
  act(() => update([{ isNone: true }, account(7n)]));
  expect(latest().assets.map((a) => a.assetId)).toEqual([4, 1]);
  expect(ordinary).toHaveBeenCalledOnce();
  expect(foreign).not.toHaveBeenCalled();
});

it("preserves foreign storage codecs and the transferable field used by the transfer popup", async () => {
  const data = ["Z", "A", "B", "C"].map((assetId) => ({
    assetId,
    storageLocation: { hash: assetId },
  }));
  metadata = { data, loading: false };
  await act(async () =>
    root.render(<SubscribedForeignAssetsList address="bob" />),
  );
  const [keys, update] = foreign.mock.calls[0];
  expect(keys).toEqual(
    [2, 1, 0, 3].map((i) => [data[i].storageLocation, "bob"]),
  );
  act(() =>
    update([account(3n, true), account(0n), account(large), { isNone: true }]),
  );
  expect(latest().assets).toEqual([
    { ...data[2], balance: "3", transferable: "0" },
    { ...data[0], balance: String(large), transferable: String(large) },
  ]);
  expect(latest().assets[0].storageLocation).toBe(data[2].storageLocation);
  expect(setCount).toHaveBeenLastCalledWith("assets", 2);
  expect(foreign).toHaveBeenCalledOnce();
  expect(ordinary).not.toHaveBeenCalled();
});
