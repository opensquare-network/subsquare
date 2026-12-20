import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { acquireChainApi } from "next-common/services/chain/sharedChainApi";
import { getChainApi } from "next-common/utils/getChainApi";
import retainSubmittedApi from "./retainSubmittedApi";

vi.mock("next-common/utils/getChainApi", () => ({ getChainApi: vi.fn() }));
beforeEach(() => {
  vi.useFakeTimers();
  getChainApi.mockResolvedValue({ disconnect: vi.fn() });
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("keeps the same source API after the popup closes until both transactions finish", async () => {
  const popup = acquireChainApi([{ url: "relay" }], "polkadot");
  const api = await popup.promise;
  const first = retainSubmittedApi(api);
  const second = retainSubmittedApi(api);
  popup.release();
  first();
  first();
  await vi.advanceTimersByTimeAsync(1000);
  expect(api.disconnect).not.toHaveBeenCalled();
  second();
  await vi.advanceTimersByTimeAsync(0);
  expect(api.disconnect).toHaveBeenCalledOnce();
  expect(getChainApi).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it("leaves page clients alone and eventually releases an abandoned status watch", async () => {
  expect(retainSubmittedApi({})).toBeUndefined();
  expect(vi.getTimerCount()).toBe(0);
  const popup = acquireChainApi([{ url: "people" }], "polkadot-people");
  const api = await popup.promise;
  const finish = retainSubmittedApi(api);
  popup.release();
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  finish();
  expect(api.disconnect).toHaveBeenCalledOnce();
});
