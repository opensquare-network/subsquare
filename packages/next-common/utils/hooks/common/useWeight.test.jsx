// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useWeight, { ZERO_ACCOUNT } from "./useWeight";

let root, api, renders;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
const a = { encodedLength: 2 },
  b = { encodedLength: 3 };
const scalar = { toBn: () => 123 };
const v2 = { refTime: scalar, proofSize: { toBn: () => 12 } };
function connection(isV2 = true) {
  const paymentInfo = vi.fn().mockResolvedValue({ weight: v2 });
  return {
    registry: { createType: () => (isV2 ? {} : scalar) },
    call: { transactionPaymentApi: {} },
    tx: vi.fn(() => ({ paymentInfo })),
    paymentInfo,
  };
}
function Probe({ call }) {
  renders.push(useWeight(call));
  return null;
}
const last = () => renders.at(-1);
async function show(call) {
  renders = [];
  await act(async () => root.render(<Probe call={call} />));
  await act(async () => vi.advanceTimersByTime(0));
  return renders[0];
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = connection();
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it.each([
  [scalar, 123],
  [{ refTime: scalar }, 123],
  [v2, v2],
])(
  "preserves the runtime weight shape for case %#",
  async (weight, expected) => {
    api = connection(weight === v2);
    api.paymentInfo.mockResolvedValue({ weight });
    await show(a);
    expect(api.paymentInfo).toHaveBeenCalledExactlyOnceWith(ZERO_ACCOUNT);
    expect(last().state).toMatchObject({
      weight: expected,
      encodedCallLength: 2,
    });
    await show(a);
    expect(api.tx).toHaveBeenCalledOnce();
  },
);

it("hides a resolved weight immediately when the call, API or runtime changes", async () => {
  await show(a);
  api = connection(false);
  const first = await show(a);
  expect(first.isLoading).toBe(true);
  expect(first.state.weight).toBeUndefined();
  expect(last().state.weight).toBe(123);
  expect((await show(b)).state.weight).toBeUndefined();
  expect((await show(null)).state.weight).toBeUndefined();
  api = null;
  expect((await show(a)).state.weight).toBeUndefined();
});

it("ignores out-of-order responses including a return to the same call", async () => {
  const old = Promise.withResolvers(),
    middle = Promise.withResolvers();
  api.paymentInfo
    .mockReturnValueOnce(old.promise)
    .mockReturnValueOnce(middle.promise);
  await show(a);
  await show(b);
  await show(a);
  const stale = { toBn: vi.fn(() => 999) };
  await act(async () => {
    middle.resolve({ weight: stale });
    old.resolve({ weight: stale });
  });
  expect(stale.toBn).not.toHaveBeenCalled();
  expect(last().state.weight).toBe(v2);
});

it("clears on rejection and retries the current payment query", async () => {
  await show(a);
  api.paymentInfo.mockRejectedValueOnce(Error("offline"));
  await show(b);
  expect(last()).toMatchObject({ failed: true, isLoading: false });
  expect(last().state.weight).toBeUndefined();
  await act(async () => last().retry());
  expect(last().state.weight).toBe(v2);
  expect(api.tx).toHaveBeenLastCalledWith(b);
});

it("does not use a default weight if payment RPC is unavailable", async () => {
  api.call = {};
  await show(a);
  expect(last().failed).toBe(true);
  expect(last().state.weight).toBeUndefined();
  expect(api.tx).not.toHaveBeenCalled();
});
