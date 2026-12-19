// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useCallResult from "./useCallResult";

const loading = { call: null, isLoading: true };
let root, renders;

function Probe({ load }) {
  renders.push(useCallResult(load));
  return null;
}

async function show(load) {
  renders = [];
  await act(async () => root.render(<Probe load={load} />));
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("hides a settled A on the first render back from a pending B", async () => {
  const pending = Promise.withResolvers();
  const fresh = Promise.withResolvers();
  const a = vi
    .fn()
    .mockResolvedValueOnce("old")
    .mockReturnValueOnce(fresh.promise);
  const b = vi.fn(() => pending.promise);
  expect(await show(a)).toEqual({ call: "old", isLoading: false });
  expect(await show(b)).toEqual(loading);
  await show(a);
  expect(renders[0]).toEqual(loading);
  expect(b.mock.calls[0][0].aborted).toBe(true);
  await act(async () => pending.resolve("late B"));
  expect(renders.at(-1)).toEqual(loading);
  await act(async () => fresh.resolve("fresh"));
  expect(await show(a)).toEqual({ call: "fresh", isLoading: false });
  expect(a).toHaveBeenCalledTimes(2);
});

it("settles a synchronous decode failure and logs the original error once", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const error = Error("invalid call");
  const load = () => {
    throw error;
  };
  expect(await show(load)).toEqual({ call: null, isLoading: false });
  expect(log).toHaveBeenCalledExactlyOnceWith(
    "Failed to decode referendum call",
    error,
  );
});

it("aborts on disconnect and unmount and logs only the current rejection", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const old = Promise.withResolvers();
  const late = Promise.withResolvers();
  const error = Error("current");
  const load = vi
    .fn()
    .mockReturnValueOnce(old.promise)
    .mockRejectedValueOnce(error)
    .mockReturnValueOnce(late.promise);
  await show(load);
  expect(await show(null)).toEqual(loading);
  expect(load.mock.calls[0][0].aborted).toBe(true);
  expect(await show(load)).toEqual({ call: null, isLoading: false });
  await show(null);
  expect(await show(load)).toEqual(loading);
  await act(async () => root.render(null));
  expect(load.mock.calls[2][0].aborted).toBe(true);
  await act(async () => {
    old.reject(Error("disconnected"));
    late.reject(Error("unmounted"));
  });
  expect(log).toHaveBeenCalledExactlyOnceWith(
    "Failed to decode referendum call",
    error,
  );
});
