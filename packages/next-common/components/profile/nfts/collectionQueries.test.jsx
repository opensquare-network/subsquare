// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useAccountNftCollections, {
  invalidateNftCollections,
} from "./useAccountNftCollections";
import useAllNftCollections from "./useAllNftCollections";

let api, root, renders;
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: () => api,
}));
vi.mock("next-common/hooks/useAssetHubChain", () => ({
  useAssetHubChain: () => "polkadot-assethub",
}));

function setup() {
  return {
    query: {
      Nfts: {
        Account: { getEntries: vi.fn().mockResolvedValue([]) },
        Collection: { getEntries: vi.fn().mockResolvedValue([]) },
        CollectionMetadataOf: { getValues: vi.fn().mockResolvedValue([]) },
        ItemMetadataOf: { getValues: vi.fn().mockResolvedValue([]) },
      },
    },
  };
}
const held = (collection, item) => ({ keyArgs: ["address", collection, item] });
const metadata = (name) => ({
  data: new TextEncoder().encode(JSON.stringify({ name })),
});

beforeEach(() => {
  api = setup();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Holdings({ address }) {
  renders.push(useAccountNftCollections(address));
  return null;
}
function Directory() {
  renders.push(useAllNftCollections());
  return null;
}
const current = () => renders.at(-1);
async function show(ui) {
  renders = [];
  await act(async () => root.render(ui));
  return renders[0];
}

it("groups numeric IDs before names arrive and falls back to the first sorted item only for a numbered name", async () => {
  const { Account, CollectionMetadataOf, ItemMetadataOf } = api.query.Nfts;
  Account.getEntries.mockResolvedValue([
    held(10, 1),
    held(2, 12),
    held(2, 2),
    held(0, 0),
  ]);
  const pending = Promise.withResolvers();
  CollectionMetadataOf.getValues.mockReturnValue(pending.promise);
  ItemMetadataOf.getValues
    .mockResolvedValueOnce([metadata("Birds #2")])
    .mockResolvedValueOnce([metadata("One-off")]);
  await show(<Holdings address="alice" />);
  expect(Account.getEntries).toHaveBeenCalledWith(
    "alice",
    expect.objectContaining({ at: "best" }),
  );
  expect(current()).toEqual({
    collections: [
      { collectionId: 0, itemIds: [0] },
      { collectionId: 2, itemIds: [2, 12] },
      { collectionId: 10, itemIds: [1] },
    ],
    isLoading: false,
    totalItems: 4,
  });
  expect(CollectionMetadataOf.getValues.mock.calls[0][0]).toEqual([
    [0],
    [2],
    [10],
  ]);
  expect(CollectionMetadataOf.getValues.mock.calls[0][1]?.at).toBeUndefined();
  await act(async () =>
    pending.resolve([metadata("Zero"), undefined, undefined]),
  );
  expect(current().collections.map((x) => x.name)).toEqual([
    "Zero",
    "Birds",
    null,
  ]);
  expect(ItemMetadataOf.getValues.mock.calls.map((args) => args[0])).toEqual([
    [[2, 2]],
    [[10, 1]],
  ]);
});

it("keeps the current account visible during a refresh then publishes an empty holding", async () => {
  const pending = Promise.withResolvers();
  api.query.Nfts.Account.getEntries
    .mockResolvedValueOnce([held(1, 1)])
    .mockReturnValueOnce(pending.promise);
  await show(<Holdings address="alice" />);
  await act(async () => invalidateNftCollections());
  expect(current()).toMatchObject({ totalItems: 1, isLoading: false });
  await act(async () => pending.resolve([]));
  expect(current()).toEqual({
    collections: [],
    totalItems: 0,
    isLoading: false,
  });
});

it("keeps the account's empty fallback when the chain read fails", async () => {
  api.query.Nfts.Account.getEntries.mockRejectedValue(new Error("offline"));
  await show(<Holdings address="alice" />);
  expect(current()).toEqual({
    collections: [],
    totalItems: 0,
    isLoading: false,
  });
  expect(api.query.Nfts.CollectionMetadataOf.getValues).not.toHaveBeenCalled();
});

it("sorts the directory numerically and counts zero and missing values", async () => {
  const read = api.query.Nfts.Collection.getEntries;
  read.mockResolvedValue([
    { keyArgs: [10], value: { owner: { toString: () => "owner" }, items: 2n } },
    { keyArgs: [2], value: { items: 0 } },
    { keyArgs: [0] },
  ]);
  await show(<Directory />);
  expect(read).toHaveBeenCalledWith(expect.objectContaining({ at: "best" }));
  expect(current()).toEqual({
    collections: [
      { collectionId: 0, itemCount: 0, owner: undefined },
      { collectionId: 2, itemCount: 0, owner: undefined },
      { collectionId: 10, itemCount: 2, owner: "owner" },
    ],
    totalCollections: 3,
    totalItems: 2,
    isLoading: false,
  });
});

it("reports a directory failure and retains the existing empty result", async () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  api.query.Nfts.Collection.getEntries.mockRejectedValue(new Error("offline"));
  await show(<Directory />);
  expect(current()).toEqual({
    collections: [],
    isLoading: false,
    totalCollections: 0,
    totalItems: 0,
  });
  expect(report).toHaveBeenCalledOnce();
});
