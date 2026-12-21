// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import useAllOnChainProxies from "./useAllOnChainProxies";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));

let root, renders;
function Probe() {
  const result = useAllOnChainProxies();
  renders.push(result);
  return null;
}

async function show(api) {
  useContextApi.mockReturnValue(api);
  renders = [];
  await act(async () => root.render(<Probe />));
  return { first: renders[0], latest: renders.at(-1) };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

function connection(entries) {
  return { query: { proxy: { proxies: { entries } } } };
}

function definition(delegate, proxyType, delay) {
  return { delegate, proxyType, delay: { toNumber: () => delay } };
}

function entry(delegator, ...definitions) {
  return [{ args: [delegator] }, [definitions, 123]];
}

const immediate = definition("Bob", "Any", 0);
const alice = {
  delegator: "Alice",
  delegatee: "Bob",
  proxyType: "Any",
  delay: 0,
};
const carol = { ...alice, delegator: "Carol" };

it("keeps entry order, duplicate delegates, types and delays without refetching on rerender", async () => {
  const entries = vi
    .fn()
    .mockResolvedValue([
      entry("Alice", immediate, definition("Bob", "Governance", 42), immediate),
      entry("empty"),
      entry("Carol", immediate),
    ]);
  const api = connection(entries);
  const { latest } = await show(api);
  expect(latest.proxies).toEqual([
    alice,
    { ...alice, proxyType: "Governance", delay: 42 },
    alice,
    carol,
  ]);
  expect((await show(api)).latest.proxies).toBe(latest.proxies);
  expect(entries.mock.calls).toEqual([[]]);
});

it("distinguishes a missing source, a pending read and a confirmed empty list", async () => {
  const idle = {
    proxies: [],
    loading: false,
    loaded: false,
    failed: false,
    error: null,
  };
  expect((await show(null)).latest).toEqual(idle);
  expect((await show({ query: {} })).latest).toEqual(idle);
  const { first, latest } = await show(connection(async () => []));
  expect(first).toEqual({ ...idle, loading: true });
  expect(latest).toEqual({ ...idle, loaded: true });
});

it("hides the previous list immediately on a new API even with the same entries function", async () => {
  const entries = vi
    .fn()
    .mockResolvedValueOnce([entry("Alice", immediate)])
    .mockResolvedValue([]);
  expect((await show(connection(entries))).latest.proxies).toEqual([alice]);
  const { first, latest } = await show(connection(entries));
  expect(first.proxies).toEqual([]);
  expect(first.loading).toBe(true);
  expect(latest.proxies).toEqual([]);
  expect(entries).toHaveBeenCalledTimes(2);
});

it("drops a settled list on disconnect and reads the same API again on reconnect", async () => {
  const entries = vi
    .fn()
    .mockResolvedValueOnce([entry("Alice", immediate)])
    .mockResolvedValue([entry("Carol", immediate)]);
  const api = connection(entries);
  await show(api);
  expect((await show(null)).first.proxies).toEqual([]);
  const { first, latest } = await show(api);
  expect(first.loading).toBe(true);
  expect(latest.proxies).toEqual([carol]);
});

it("discards an old response before decoding after returning to the same API", async () => {
  const old = Promise.withResolvers();
  const a = connection(
    vi
      .fn()
      .mockReturnValueOnce(old.promise)
      .mockResolvedValue([entry("Carol", immediate)]),
  );
  await show(a);
  await show(connection(async () => []));
  await show(a);
  const toString = vi.fn(() => "Alice");
  await act(async () => old.resolve([entry({ toString }, immediate)]));
  expect(renders.at(-1).proxies).toEqual([carol]);
  expect(toString).not.toHaveBeenCalled();
});

it("keeps a new request loading when the old node fails", async () => {
  const old = Promise.withResolvers();
  const next = Promise.withResolvers();
  await show(connection(() => old.promise));
  await show(connection(() => next.promise));
  await act(async () => old.reject(new Error("old")));
  expect(renders.at(-1).loading).toBe(true);
  await act(async () => next.resolve([entry("Carol", immediate)]));
  expect(renders.at(-1).proxies).toEqual([carol]);
});

it("reports a rejected read separately from empty data and clears the error on retry", async () => {
  const error = new Error("unavailable");
  const { latest } = await show(connection(vi.fn().mockRejectedValue(error)));
  expect(latest).toEqual({
    proxies: [],
    loading: false,
    loaded: false,
    failed: true,
    error,
  });
  const retry = await show(connection(async () => [entry("Carol", immediate)]));
  expect(retry.first).toMatchObject({
    loading: true,
    failed: false,
    error: null,
  });
  expect(retry.latest.proxies).toEqual([carol]);
});

it.each(["read", "decode"])(
  "captures a synchronous %s error",
  async (phase) => {
    const error = new Error(phase);
    function fail() {
      throw error;
    }
    const entries =
      phase === "read"
        ? fail
        : async () => [entry({ toString: fail }, immediate)];
    const { latest } = await show(connection(entries));
    expect(latest).toEqual({
      proxies: [],
      loading: false,
      loaded: false,
      failed: true,
      error,
    });
  },
);

it("does not decode a response after unmount", async () => {
  const old = Promise.withResolvers();
  await show(connection(() => old.promise));
  act(() => root.render(null));
  const toString = vi.fn();
  await act(async () => old.resolve([entry({ toString }, immediate)]));
  expect(toString).not.toHaveBeenCalled();
});
