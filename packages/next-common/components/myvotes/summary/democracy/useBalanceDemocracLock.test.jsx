// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import useBalanceDemocracLock from "./useBalanceDemocracLock";
let api, address, root, result;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
const locks = vi.fn();
const lock = [{ id: { toHuman: () => "democrac" }, amount: 30 }];
function Reader() {
  result = useBalanceDemocracLock();
  return null;
}
function show(account) {
  address = account;
  return act(async () => root.render(<Reader />));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = { query: { balances: { locks } } };
  locks.mockResolvedValue(vi.fn());
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
it("isolates addresses, releases a late handle and clears a removed lock", async () => {
  const handle = Promise.withResolvers();
  const stop = vi.fn();
  locks.mockReturnValueOnce(handle.promise);
  await show("A");
  act(() => locks.mock.calls[0][1](lock));
  expect(result.balance).toBe("30");
  await show("B");
  expect(result.balance).toBeUndefined();
  await act(async () => handle.resolve(stop));
  expect(stop).toHaveBeenCalledOnce();
  act(() => locks.mock.calls[1][1](lock));
  act(() => locks.mock.calls[1][1]([]));
  act(() => locks.mock.calls[0][1](lock));
  expect(result.balance).toBe("0");
});
it("keeps a failed read distinct from zero and retries on the same account", async () => {
  locks.mockRejectedValueOnce(new Error("offline"));
  await show("A");
  expect(result.failed).toBe(true);
  expect(result.balance).toBeUndefined();
  await act(async () => result.retry());
  act(() => locks.mock.calls[1][1](lock));
  expect(result.balance).toBe("30");
});
