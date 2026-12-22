// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import { backendApi } from "next-common/services/nextApi";
import useExplorerMultisigHistory from "./useExplorerMultisigHistory";

let root, settings, renders;
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => settings,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => settings,
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => true,
}));

function Probe({ chain = "polkadot", address = "alice", page, size }) {
  renders.push(useExplorerMultisigHistory(chain, address, page, size));
  return null;
}
async function show(props = {}) {
  renders = [];
  await act(async () => root.render(<Probe {...props} />));
  return renders[0];
}
const current = () => renders.at(-1);
const rows = Array.from({ length: 205 }, (_, i) => ({
  address: encodeAddress(new Uint8Array(32).fill(i), 42),
  threshold: 2,
  signatories: ["a", "b"],
}));
function response(items, total = items.length, offset = 0) {
  return {
    result: {
      data: { multisigAddresses: { total, offset, multisigAddresses: items } },
    },
  };
}
function serve(primary, relay = []) {
  backendApi.fetch.mockImplementation(async (url, _, { body }) => {
    const list = url.includes("relay.") ? relay : primary;
    const { query } = JSON.parse(body);
    const offset = Number(query.match(/offset: (\d+)/)[1]);
    expect(query).toContain("limit: 100");
    return response(list.slice(offset, offset + 100), list.length, offset);
  });
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  settings = { multisigApiPrefix: "hub", assethubMigration: {} };
  backendApi.fetch.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("reads all pages once and slices locally when only page or page size changes", async () => {
  serve(rows);
  await show({ page: 21 });
  expect(current()).toMatchObject({
    loading: false,
    total: 205,
    items: rows.slice(200),
  });
  await show({ page: 2, size: 5 });
  expect(current().items).toEqual(rows.slice(5, 10));
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
});

it("merges every source page by public key and preserves the original Asset Hub record", async () => {
  settings.relayChainMultisigApiPrefix = "relay";
  const duplicate = {
    ...rows[101],
    address: encodeAddress(rows[101].address, 0),
    threshold: 3,
  };
  serve(rows.slice(0, 102), [duplicate, ...rows.slice(102), rows[0]]);
  await show({ size: 210 });
  expect(current().total).toBe(205);
  expect(current().items).toEqual(rows);
  expect(backendApi.fetch).toHaveBeenCalledTimes(4);
});

it("stays idle without a signatory or API configuration", async () => {
  await show({ address: "" });
  expect(current()).toMatchObject({ loading: false, items: [], total: 0 });
  settings = {};
  await show();
  expect(current()).toMatchObject({ loading: false, items: [], total: 0 });
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("hides stale results immediately and aborts in-flight pages on switch, disconnect and unmount", async () => {
  const late = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce(response(rows.slice(0, 1)))
    .mockReturnValueOnce(late.promise)
    .mockImplementation(() => new Promise(() => {}));
  const signal = (i) => backendApi.fetch.mock.calls[i][2].signal;
  await show();
  expect(current().total).toBe(1);
  const pending = { loading: true, items: [], total: 0 };
  expect(await show({ address: "bob" })).toMatchObject(pending);
  expect(await show({ chain: "kusama" })).toMatchObject(pending);
  expect(signal(1)?.aborted).toBe(true);
  await act(async () => late.resolve(response(rows.slice(0, 100), 205)));
  expect(current()).toMatchObject(pending);
  expect(backendApi.fetch).toHaveBeenCalledTimes(3);
  await show({ address: null });
  expect(signal(2).aborted).toBe(true);
  await show();
  act(() => root.render(null));
  expect(signal(3).aborted).toBe(true);
});

it("reports a GraphQL failure on one side, even with partial data, and can retry", async () => {
  settings.relayChainMultisigApiPrefix = "relay";
  backendApi.fetch.mockImplementation(async (url) =>
    url.includes("relay.")
      ? {
          result: {
            ...response([]).result,
            errors: [{ message: "unavailable" }],
          },
        }
      : response([rows[0]]),
  );
  await show();
  expect(current().error?.message).toBe("unavailable");
  expect(current().items).toEqual([]);
  serve([rows[0]], [rows[1]]);
  await act(async () => current().retry());
  expect(current()).toMatchObject({
    loading: false,
    error: null,
    total: 2,
    items: rows.slice(0, 2),
  });
});

it("stops the other source on failure without requiring AbortSignal.any", async () => {
  vi.stubGlobal("AbortSignal", class {});
  settings.relayChainMultisigApiPrefix = "relay";
  const late = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(late.promise)
    .mockResolvedValueOnce({ error: { message: "offline" } });
  await show();
  expect(current().error?.message).toBe("offline");
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
  await act(async () => late.resolve(response(rows.slice(0, 100), 205)));
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it.each([
  ["HTTP failure", { error: { message: "offline" } }],
  ["missing data", { result: { data: null } }],
  ["invalid total", response([], -1)],
  ["premature empty page", response([], 205)],
  ["repeated offset", response(rows.slice(0, 100), 205)],
  ["repeated records", response(rows.slice(0, 100), 205, 100)],
])(
  "stops and reports %s without exposing incomplete results",
  async (_, badPage) => {
    backendApi.fetch
      .mockResolvedValueOnce(response(rows.slice(0, 100), 205))
      .mockResolvedValueOnce(badPage)
      .mockRejectedValue(Error("unexpected extra page"));
    await show();
    expect(current().error).toBeTruthy();
    expect(current().items).toEqual([]);
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  },
);
