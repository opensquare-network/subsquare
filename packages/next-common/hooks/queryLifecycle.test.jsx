// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";
import useAssetEntries from "./assets/useAssetEntries";
import useRelationshipQuery from "./useRelationshipQuery";
import useAsyncQuery from "./useAsyncQuery";

let root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function observe(useQuery) {
  const renders = [];
  function Probe({ args }) {
    renders.push(useQuery(...args));
    return null;
  }
  return async (...args) => {
    renders.length = 0;
    await act(async () => root.render(<Probe args={args} />));
    return { first: renders[0], latest: renders.at(-1) };
  };
}

it("aborts only the replaced read and ignores work that outlives cleanup", async () => {
  const show = observe(useAsyncQuery);
  const first = Promise.withResolvers();
  const read = vi
    .fn()
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(2);
  const decode = vi.fn((value) => value * 2);
  await show(read, decode);
  const [oldSignal] = read.mock.calls[0];
  expect(oldSignal.aborted).toBe(false);
  await show(null, decode);
  expect(oldSignal.aborted).toBe(true);
  const { latest } = await show(read, decode);
  const [signal] = read.mock.calls[1];
  expect(signal.aborted).toBe(false);
  expect(latest.value).toBe(4);
  await act(async () => first.resolve(1));
  expect(decode).toHaveBeenCalledOnce();
  expect((await show(read, decode)).latest).toBe(latest);
  act(() => root.render(null));
  expect(signal.aborted).toBe(true);
});

it("briefly loads a disabled relationship query without reading or keeping the old value", async () => {
  const show = observe(useRelationshipQuery);
  const read = vi.fn().mockResolvedValue(false);
  expect((await show(read, "alice")).latest.value).toBe(false);
  const { first, latest } = await show(read, "alice", false);
  expect(first).toEqual({
    value: undefined,
    loading: true,
    failed: false,
    error: null,
  });
  expect(latest).toEqual({ ...first, loading: false });
  expect(read).toHaveBeenCalledOnce();
  expect((await show(read, "alice")).first.loading).toBe(true);
  expect(read).toHaveBeenCalledTimes(2);
});

it("reports a synchronous relationship error and allows a read without an input", async () => {
  const show = observe(useRelationshipQuery);
  const error = new Error("unavailable");
  const read = vi
    .fn()
    .mockImplementationOnce(() => {
      throw error;
    })
    .mockResolvedValue([]);
  expect((await show(read, "alice")).latest).toEqual({
    value: null,
    loading: false,
    failed: true,
    error,
  });
  const { first, latest } = await show(read);
  expect(first).toMatchObject({ loading: true, failed: false, error: null });
  expect(latest).toEqual({
    value: [],
    loading: false,
    failed: false,
    error: null,
  });
});

it("distinguishes a missing treasury source, a failed read and a confirmed zero", async () => {
  const show = observe(useTreasuryQuery);
  const read = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(0n);
  const source = {};
  expect((await show(null, read)).latest).toBeNull();
  expect(read).not.toHaveBeenCalled();
  const { first, latest } = await show(source, read);
  expect(first).toBeNull();
  expect(latest).toStrictEqual({ source, value: undefined });
  expect((await show(source, read)).latest).toBe(latest);
  expect((await show(null, read)).first).toBeNull();
  expect((await show(source, read)).latest).toEqual({ source, value: 0n });
  expect(read).toHaveBeenCalledTimes(2);
});

it("hides the previous treasury result when returning to the same source object", async () => {
  const show = observe(useTreasuryQuery);
  const a = {};
  const b = {};
  const pending = Promise.withResolvers();
  const read = vi
    .fn()
    .mockResolvedValueOnce(10)
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(30);
  expect((await show(a, read)).latest.value).toBe(10);
  expect((await show(b, read)).latest).toBeNull();
  const revisit = await show(a, read);
  expect(revisit.first).toBeNull();
  expect(revisit.latest.value).toBe(30);
  await act(async () => pending.reject(new Error("late failure")));
  expect((await show(a, read)).latest).toBe(revisit.latest);
  expect(read).toHaveBeenCalledTimes(3);
});

it("hides the previous treasury result when only the reader changes", async () => {
  const show = observe(useTreasuryQuery);
  const source = {};
  const other = vi.fn().mockResolvedValue(40);
  expect((await show(source, () => 10)).latest.value).toBe(10);
  const switched = await show(source, other);
  expect(switched.first).toBeNull();
  expect(switched.latest.value).toBe(40);
  expect(other).toHaveBeenCalledOnce();
});

it("waits for the API and discards old entries before decoding when the decoder changes", async () => {
  const show = observe(useAssetEntries);
  const pending = Promise.withResolvers();
  const entries = vi
    .fn()
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValue([2]);
  const api = { query: { assets: { asset: { entries } } } };
  const old = vi.fn();
  const current = vi.fn((rows) => rows);
  const waiting = {
    data: undefined,
    loading: true,
    failed: false,
    error: null,
  };
  expect((await show(null, "assets", "asset", old)).latest).toEqual(waiting);
  expect((await show(api, "assets", "asset", old)).latest).toEqual(waiting);
  const { latest } = await show(api, "assets", "asset", current);
  expect(latest).toEqual({ ...waiting, data: [2], loading: false });
  await act(async () => pending.resolve([1]));
  expect(old).not.toHaveBeenCalled();
  expect(current).toHaveBeenCalledOnce();
  expect((await show(api, "assets", "asset", current)).latest).toEqual(latest);
  expect(entries).toHaveBeenCalledTimes(2);
});
