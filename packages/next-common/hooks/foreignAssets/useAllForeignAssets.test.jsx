// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import useAllForeignAssets from "./useAllForeignAssets";

vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubApi: vi.fn(),
}));
vi.mock("next-common/utils/consts/foreignAssets", () => ({
  foreignAssetInfo: {},
}));

function metadata(symbol) {
  const location = { hash: "id", toJSON: () => ({ parents: 1 }) };
  return [
    [
      { args: [location] },
      {
        name: { toHuman: () => symbol },
        symbol: { toHuman: () => symbol },
        decimals: { toNumber: () => 6 },
        isFrozen: { toJSON: () => false },
      },
    ],
  ];
}

function api(rows = [], details = []) {
  return {
    query: {
      foreignAssets: {
        metadata: { entries: vi.fn(async () => rows) },
        asset: { entries: vi.fn(async () => details) },
      },
    },
  };
}

let root, renders;
function Probe() {
  renders.push(useAllForeignAssets());
  return null;
}
async function show(node) {
  useAssetHubApi.mockReturnValue(node);
  renders = [];
  await act(async () => root.render(<Probe />));
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("waits for a connection and reads each storage once per API", async () => {
  expect(await show(null)).toMatchObject({ loading: true, data: undefined });
  const node = api();
  await show(node);
  expect(await show(node)).toMatchObject({ loading: false, data: [] });
  expect(node.query.foreignAssets.metadata.entries).toHaveBeenCalledTimes(1);
  expect(node.query.foreignAssets.asset.entries).toHaveBeenCalledTimes(1);
});

it("hides both previous lists immediately and waits for details from the new API", async () => {
  const pending = Promise.withResolvers();
  const a = api(metadata("A"));
  expect((await show(a)).data[0].symbol).toBe("A");
  await show(api(metadata("B"), pending.promise));
  expect(
    renders.every((result) => result.loading && result.data === undefined),
  ).toBe(true);
  await act(async () => pending.resolve([]));
  expect(renders.at(-1).data[0].symbol).toBe("B");
  await show(null);
  expect(renders[0]).toMatchObject({ loading: true, data: undefined });
});

it("starts a fresh read on returning to A and ignores a late B response", async () => {
  const pending = Promise.withResolvers();
  const a = api(metadata("A"));
  await show(a);
  await show(api(pending.promise));
  await show(a);
  expect(renders[0]).toMatchObject({ loading: true, data: undefined });
  expect(a.query.foreignAssets.metadata.entries).toHaveBeenCalledTimes(2);
  await act(async () => pending.resolve(metadata("B")));
  expect(renders.at(-1).data[0].symbol).toBe("A");
});

it.each(["asset", "metadata"])(
  "reports failed %s reads and recovers on a new API",
  async (storage) => {
    const node = api();
    const error = new Error("offline");
    node.query.foreignAssets[storage].entries.mockRejectedValueOnce(error);
    expect(await show(node)).toMatchObject({
      failed: true,
      error,
      loading: false,
      data: undefined,
    });
    expect(await show(api())).toMatchObject({
      failed: false,
      error: null,
      loading: false,
      data: [],
    });
  },
);

it("reports decoding errors instead of rendering an empty list", async () => {
  const rows = metadata("A");
  rows[0][1].decimals.toNumber = () => {
    throw new Error("invalid decimals");
  };
  expect(await show(api(rows))).toMatchObject({
    failed: true,
    loading: false,
    data: undefined,
  });
});

it("ignores late reads after unmount without decoding stale metadata", async () => {
  const pending = Promise.withResolvers();
  await show(api(pending.promise));
  act(() => root.render(null));
  const rows = metadata("A");
  const decode = vi.spyOn(rows[0][1].symbol, "toHuman");
  await act(async () => pending.resolve(rows));
  expect(decode).not.toHaveBeenCalled();
});
