// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useTreasuryQuery from "next-common/utils/hooks/useTreasuryQuery";
import { usePeriodValue } from "../components/summary/treasurySummary/useSpendPeriodProgress";
import useAssetEntries from "./assets/useAssetEntries";
import useRelationshipQuery from "./useRelationshipQuery";
import useAsyncQuery from "./useAsyncQuery";

vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({
  default: () => null,
}));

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

function observePeriodValue() {
  const renders = [];
  function Probe({ read }) {
    renders.push(usePeriodValue(read));
    return null;
  }
  return async (read) => {
    renders.length = 0;
    await act(async () => root.render(<Probe read={read} />));
    return { first: renders[0], latest: renders.at(-1) };
  };
}

it("passes the treasury read an AbortSignal and aborts it on replacement", async () => {
  const show = observe(useTreasuryQuery);
  const first = Promise.withResolvers();
  const read = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValue(2);
  const a = {};
  const b = {};

  await show(a, read);
  const [firstSource, firstSignal] = read.mock.calls[0];
  expect(firstSource).toBe(a);
  expect(firstSignal).toBeInstanceOf(AbortSignal);
  await show(b, read);
  expect(firstSignal.aborted).toBe(true);
  await act(async () => first.resolve(1));
  expect((await show(b, read)).latest.value).toBe(2);
});

it("retries an async query after it is disabled", async () => {
  const show = observe(useAsyncQuery);
  const error = new Error("temporary failure");
  const read = vi.fn().mockRejectedValueOnce(error).mockResolvedValueOnce(3);

  expect((await show(read)).latest).toMatchObject({
    failed: true,
    error,
  });
  expect((await show(null)).latest).toBeNull();
  expect((await show(read)).latest).toMatchObject({
    value: 3,
    failed: false,
    error: null,
  });
  expect(read).toHaveBeenCalledTimes(2);
});

it("isolates period reads across A to B to A and aborts the current signal", async () => {
  const show = observePeriodValue();
  const pendingB = Promise.withResolvers();
  const readA = vi
    .fn()
    .mockResolvedValueOnce("old")
    .mockResolvedValueOnce("fresh");
  const readB = vi.fn().mockReturnValue(pendingB.promise);

  expect((await show(readA)).latest).toBe("old");
  expect((await show(readB)).latest).toBeUndefined();
  const revisit = await show(readA);
  expect(revisit.first).toBeUndefined();
  expect(revisit.latest).toBe("fresh");
  expect(readB.mock.calls[0][0]).toBeInstanceOf(AbortSignal);
  expect(readB.mock.calls[0][0].aborted).toBe(true);
  await act(async () => pendingB.resolve("stale"));
  expect((await show(readA)).latest).toBe("fresh");
  const currentSignal = readA.mock.calls[1][0];
  act(() => root.render(null));
  expect(currentSignal.aborted).toBe(true);
});

it("settles a synchronous period read failure and recovers on retry", async () => {
  const show = observePeriodValue();
  const error = new Error("period unavailable");
  const read = vi
    .fn()
    .mockImplementationOnce(() => {
      throw error;
    })
    .mockResolvedValueOnce("recovered");

  expect((await show(read)).latest).toBeUndefined();
  expect((await show(null)).latest).toBeUndefined();
  expect((await show(read)).latest).toBe("recovered");
  expect(read).toHaveBeenCalledTimes(2);
});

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
    retry: expect.any(Function),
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
