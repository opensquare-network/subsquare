// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resolveMetadataName } from "next-common/utils/nft/metadata";
import useNftCollectionMetadata from "./useNftCollectionMetadata";
import useNftItemNames from "./useNftItemNames";
import { invalidateNftCollections } from "./useAccountNftCollections";

let api, root, renders, client;
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: () => api,
  useAssetHubPapiConnection: () => ({ api, client }),
}));
vi.mock("next-common/hooks/useAssetHubChain", () => ({
  useAssetHubChain: () => "polkadot-assethub",
}));
vi.mock("next-common/utils/nft/metadata", () => ({
  resolveMetadataName: vi.fn(),
}));

function metadata(name) {
  return { data: new TextEncoder().encode(name) };
}

function createApi(prefix = "") {
  const getValues = () =>
    vi.fn(async (keys) => keys.map((key) => metadata(prefix + key.join("/"))));
  return {
    query: {
      Nfts: {
        CollectionMetadataOf: { getValues: getValues() },
        ItemMetadataOf: { getValues: getValues() },
      },
    },
  };
}

function Collections({ collections }) {
  renders.push(useNftCollectionMetadata(collections));
  return null;
}

function Items({ collection = 0, ids, history = renders }) {
  history.push(useNftItemNames(collection, ids));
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
  api = createApi();
  client = null;
  resolveMetadataName
    .mockReset()
    .mockImplementation(async (data) =>
      data ? new TextDecoder().decode(data) : null,
    );
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("batches distinct collections at best and subscribes again on A-B-A", async () => {
  const { getValues } = api.query.Nfts.CollectionMetadataOf;
  const pending = Promise.withResolvers();
  getValues.mockReturnValueOnce(pending.promise);
  const page = (...ids) => (
    <Collections collections={ids.map((collectionId) => ({ collectionId }))} />
  );
  await render(page(0, 1, 0));
  expect(await render(page(1, 2))).toEqual({ 2: "2" });
  expect(await render(page(0, 1))).toEqual({});
  expect(getValues.mock.calls).toEqual([
    [[[0], [1]], { at: "best" }],
    [[[2]], { at: "best" }],
  ]);
  await act(async () => pending.resolve([metadata("zero"), metadata("one")]));
  expect(renders.at(-1)).toEqual({ 0: "zero", 1: "one" });
});

it("batches only new items on overlapping pages at best", async () => {
  const { getValues } = api.query.Nfts.ItemMetadataOf;
  const pending = Promise.withResolvers();
  getValues.mockReturnValueOnce(pending.promise);
  await render(<Items ids={[0, 1, 1]} />);
  expect(await render(<Items ids={[1, 2]} />)).toEqual({ 2: "0/2" });
  await act(async () => pending.resolve([metadata("zero"), metadata("one")]));
  expect(renders.at(-1)).toEqual({ 1: "one", 2: "0/2" });
  expect(await render(<Items ids={[2, 0]} />)).toEqual({ 0: "zero", 2: "0/2" });
  expect(getValues.mock.calls).toEqual([
    [
      [
        [0, 0],
        [0, 1],
      ],
      { at: "best" },
    ],
    [[[0, 2]], { at: "best" }],
  ]);
});

it("drops pending item reads on a matching refresh and ignores their late bytes", async () => {
  const pending = Promise.withResolvers();
  const { getValues } = api.query.Nfts.ItemMetadataOf;
  getValues.mockReturnValueOnce(pending.promise);
  await render(<Items ids={[0]} />);
  await act(async () => invalidateNftCollections("kusama-assethub"));
  expect(getValues).toHaveBeenCalledOnce();
  await act(async () => invalidateNftCollections("polkadot-assethub"));
  expect(renders.at(-1)).toEqual({ 0: "0/0" });
  await act(async () => pending.resolve([metadata("obsolete")]));
  expect(renders.at(-1)).toEqual({ 0: "0/0" });
  await render(<Items ids={[]} />);
  expect(await render(<Items ids={[0]} />)).toEqual({ 0: "0/0" });
  expect(getValues).toHaveBeenCalledTimes(2);
});

it("refreshes both name caches on a replaced best branch, skipping ordinary heads", async () => {
  let emit;
  const subscribe = vi.fn(({ next }) => {
    emit = next;
    next([{ hash: "a" }]);
    return { unsubscribe: vi.fn() };
  });
  client = { bestBlocks$: { subscribe } };
  const { CollectionMetadataOf, ItemMetadataOf } = api.query.Nfts;
  const items = [];
  await render(
    <>
      <Collections collections={[{ collectionId: 0 }]} />
      <Items ids={[0]} history={items} />
    </>,
  );
  expect(renders.at(-1)).toEqual({ 0: "0" });
  expect(items.at(-1)).toEqual({ 0: "0/0" });
  expect(subscribe).toHaveBeenCalledOnce();
  await act(async () => emit([{ hash: "b" }, { hash: "a" }]));
  expect(ItemMetadataOf.getValues).toHaveBeenCalledOnce();
  expect(CollectionMetadataOf.getValues).toHaveBeenCalledOnce();
  CollectionMetadataOf.getValues.mockResolvedValue([metadata("new")]);
  ItemMetadataOf.getValues.mockResolvedValue([undefined]);
  await act(async () => emit([{ hash: "c" }, { hash: "a" }]));
  expect(renders.at(-1)).toEqual({ 0: "new" });
  expect(items.at(-1)).toEqual({ 0: null });
});

it("streams each pending name to both subscribers and survives one unmount", async () => {
  const first = Promise.withResolvers();
  const last = Promise.withResolvers();
  resolveMetadataName
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(last.promise);
  const left = [];
  const right = [];
  const list = (showLeft) => (
    <>
      {showLeft && <Items ids={[3, 4]} history={left} />}
      <Items ids={[3, 4]} history={right} />
    </>
  );
  await render(list(true));
  await act(async () => first.resolve("first"));
  expect(left.at(-1)).toEqual({ 3: "first" });
  expect(right.at(-1)).toEqual({ 3: "first" });
  await render(list(false));
  await act(async () => last.resolve("last"));
  expect(left.at(-1)).toEqual({ 3: "first" });
  expect(right.at(-1)).toEqual({ 3: "first", 4: "last" });
  expect(api.query.Nfts.ItemMetadataOf.getValues).toHaveBeenCalledTimes(1);
  expect(resolveMetadataName).toHaveBeenCalledTimes(2);
});

it("isolates identical item IDs on collection changes and ignores late names", async () => {
  const pending = Promise.withResolvers();
  resolveMetadataName.mockReturnValueOnce(pending.promise);
  const page = (collection) => <Items collection={collection} ids={[5, 6]} />;
  expect(await render(page(1))).toEqual({ 6: "1/6" });
  expect(await render(page(2))).toEqual({ 5: "2/5", 6: "2/6" });
  expect(renders[0]).toEqual({});
  await act(async () => pending.resolve("late"));
  expect(renders.at(-1)).toEqual({ 5: "2/5", 6: "2/6" });
});

it.each([
  [
    "collection",
    () => <Collections collections={[{ collectionId: 7 }]} />,
    "7",
  ],
  ["item", () => <Items ids={[7]} />, "0/7"],
])(
  "isolates %s names by API and keeps equivalent renders stable",
  async (_, page, name) => {
    const names = await render(page());
    expect(names).toEqual({ 7: name });
    expect(await render(page())).toBe(names);
    expect(resolveMetadataName).toHaveBeenCalledTimes(1);
    api = createApi("new ");
    expect(await render(page())).toEqual({ 7: `new ${name}` });
    expect(renders[0][7]).toBeUndefined();
    api = null;
    expect(await render(page())).toEqual({});
  },
);

it("ignores an old API's late batch while the new API resolves the same ID", async () => {
  const pending = Promise.withResolvers();
  api.query.Nfts.CollectionMetadataOf.getValues.mockReturnValueOnce(
    pending.promise,
  );
  const page = () => <Collections collections={[{ collectionId: 7 }]} />;
  await render(page());
  api = createApi("new ");
  expect(await render(page())).toEqual({ 7: "new 7" });
  await act(async () => pending.resolve([metadata("old 7")]));
  expect(renders.at(-1)).toEqual({ 7: "new 7" });
});

it("retries an item name on A-B-A even if B is still pending", async () => {
  const pending = Promise.withResolvers();
  resolveMetadataName
    .mockResolvedValueOnce(null)
    .mockReturnValueOnce(pending.promise);
  const page = <Items ids={[7]} />;
  expect(await render(page)).toEqual({ 7: null });
  expect(await render(<Items ids={[8]} />)).toEqual({});
  expect(await render(page)).toEqual({ 7: "0/7" });
  expect(renders[0][7]).toBeUndefined();
  expect(api.query.Nfts.ItemMetadataOf.getValues).toHaveBeenCalledTimes(2);
  await act(async () => pending.resolve("late"));
  expect(renders.at(-1)).toEqual({ 7: "0/7" });
});

it("retries a failed chain batch and missing data on a later visit", async () => {
  const { getValues } = api.query.Nfts.ItemMetadataOf;
  getValues
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce([undefined]);
  const items = <Items ids={[8]} />;
  expect(await render(items)).toEqual({ 8: null });
  await render(<Items ids={null} />);
  expect(await render(items)).toEqual({ 8: null });
  await render(<Items ids={[]} />);
  expect(await render(items)).toEqual({ 8: "0/8" });
  expect(getValues).toHaveBeenCalledTimes(3);
});

it("reuses collection bytes but retries null or rejected names after leaving the page", async () => {
  resolveMetadataName
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error("gateway"));
  const page = (
    <Collections collections={[{ collectionId: 8 }, { collectionId: 9 }]} />
  );
  expect(await render(page)).toEqual({ 8: null, 9: null });
  await render(<Collections collections={[]} />);
  expect(await render(page)).toEqual({ 8: "8", 9: "9" });
  expect(renders[0]).toEqual({});
  expect(api.query.Nfts.CollectionMetadataOf.getValues).toHaveBeenCalledTimes(
    1,
  );
});
