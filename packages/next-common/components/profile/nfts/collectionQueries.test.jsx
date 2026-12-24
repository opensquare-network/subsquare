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
  useAssetHubPapiConnection: () => ({ api }),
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
  const options = {
    at: "best",
    signal: Account.getEntries.mock.calls[0][1].signal,
  };
  expect(CollectionMetadataOf.getValues.mock.calls[0][1]).toEqual(options);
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
  expect(ItemMetadataOf.getValues.mock.calls.map((args) => args[1])).toEqual([
    options,
    options,
  ]);
});

it("uses the best fallback even when finalized has a collection name", async () => {
  const { Account, CollectionMetadataOf, ItemMetadataOf } = api.query.Nfts;
  Account.getEntries.mockResolvedValue([held(0, 0)]);
  CollectionMetadataOf.getValues.mockImplementation(async (_, { at }) => [
    at === "best" ? undefined : metadata("Old"),
  ]);
  ItemMetadataOf.getValues.mockImplementation(async (_, { at }) => [
    metadata(at === "best" ? "New #0" : "Old #0"),
  ]);
  await show(<Holdings address="alice" />);
  expect(current().collections[0].name).toBe("New");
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

const waiting = { collections: null, totalItems: 0, isLoading: true };

it("hides holdings on the first render of an account or node change, disconnect and return", async () => {
  api.query.Nfts.Account.getEntries.mockResolvedValue([held(1, 1)]);
  await show(<Holdings address="alice" />);
  expect(current().totalItems).toBe(1);
  expect(await show(<Holdings address="bob" />)).toEqual(waiting);
  expect(await show(<Holdings address="alice" />)).toEqual(waiting);
  const first = api;
  api = setup();
  expect(await show(<Holdings address="alice" />)).toEqual(waiting);
  expect(current().totalItems).toBe(0);
  api = first;
  expect(await show(<Holdings address="alice" />)).toEqual(waiting);
  expect(await show(<Holdings address={null} />)).toEqual(waiting);
  expect(current()).toEqual(waiting);
  await show(<Holdings address="bob" />);
  api = null;
  expect(await show(<Holdings address="bob" />)).toEqual(waiting);
});

it("ignores the original visit's account read before starting metadata work on A → B → A", async () => {
  const old = Promise.withResolvers();
  const { Account, CollectionMetadataOf } = api.query.Nfts;
  Account.getEntries
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([held(2, 3)]);
  await show(<Holdings address="alice" />);
  await show(<Holdings address="bob" />);
  await show(<Holdings address="alice" />);
  await act(async () => old.resolve([held(7, 7)]));
  expect(current().collections[0].collectionId).toBe(2);
  expect(CollectionMetadataOf.getValues).toHaveBeenCalledOnce();
  expect(Account.getEntries.mock.calls[0][1].signal.aborted).toBe(true);
});

it("cancels late metadata and does not start a fallback after unmount", async () => {
  const pending = Promise.withResolvers();
  const { Account, CollectionMetadataOf, ItemMetadataOf } = api.query.Nfts;
  Account.getEntries.mockResolvedValue([held(1, 1)]);
  CollectionMetadataOf.getValues.mockReturnValue(pending.promise);
  await show(<Holdings address="alice" />);
  await show(null);
  await act(async () => pending.resolve([]));
  expect(ItemMetadataOf.getValues).not.toHaveBeenCalled();
  expect(CollectionMetadataOf.getValues.mock.calls[0][1].signal.aborted).toBe(
    true,
  );
});

it("ignores refresh notifications for another Asset Hub", async () => {
  await show(<Holdings address="alice" />);
  await act(async () => invalidateNftCollections("kusama-assethub"));
  expect(api.query.Nfts.Account.getEntries).toHaveBeenCalledOnce();
  await act(async () => invalidateNftCollections("polkadot-assethub"));
  expect(api.query.Nfts.Account.getEntries).toHaveBeenCalledTimes(2);
});

it("clears the directory before the next effect and ignores errors from another API", async () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  const pending = Promise.withResolvers();
  const read = api.query.Nfts.Collection.getEntries;
  read.mockResolvedValueOnce([{ keyArgs: [0], value: { items: 9 } }]);
  await show(<Directory />);
  api = setup();
  api.query.Nfts.Collection.getEntries.mockReturnValue(pending.promise);
  expect(await show(<Directory />)).toEqual({
    ...waiting,
    totalCollections: 0,
  });
  api = null;
  expect(await show(<Directory />)).toEqual({
    ...waiting,
    totalCollections: 0,
  });
  await act(async () => pending.reject(new Error("old")));
  expect(report).not.toHaveBeenCalled();
  expect(read.mock.calls[0][0].signal.aborted).toBe(true);
});
