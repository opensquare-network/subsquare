// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useAddressVestingData from "./useAddressVestingData";

let api, latestHeight, root, renders;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => null }));
vi.mock("next-common/hooks/ahm/useAhmLatestHeightSnapshot", () => ({
  default: () => ({ latestHeight, isLoading: latestHeight == null }),
}));

const option = {
  isNone: false,
  unwrap: () => [{ startingBlock: 10, perBlock: 2n, locked: 100n }],
};
const locks = (amount) => [{ id: "0x76657374696e6720", amount }];
function connection() {
  const vesting = vi.fn().mockResolvedValue(option);
  const readLocks = vi.fn(async (address) =>
    locks(address === "alice" ? 100n : 90n),
  );
  return {
    query: { vesting: { vesting }, balances: { locks: readLocks } },
    vesting,
    readLocks,
  };
}
function Probe({ address }) {
  renders.push(useAddressVestingData(address));
  return null;
}
const current = () => renders.at(-1);
async function show(address) {
  renders = [];
  await act(async () => root.render(<Probe address={address} />));
  return renders[0];
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  latestHeight = 20;
  api = connection();
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("reads the profile's schedules and locks and keeps zero distinct from no schedule", async () => {
  expect(await show("alice")).toMatchObject({ data: null, isLoading: true });
  expect(current()).toMatchObject({
    isLoading: false,
    data: {
      account: "alice",
      currentBalanceInLock: "100",
      totalVesting: "100",
      totalLockedNow: "80",
      unlockable: "20",
      schedulesCount: 1,
    },
  });
  expect(api.vesting).toHaveBeenCalledWith("alice");
  expect(api.readLocks).toHaveBeenCalledWith("alice");
  api.readLocks.mockResolvedValueOnce([]);
  await act(async () => current().update());
  expect(current().data.unlockable).toBe("0");
  api.vesting.mockResolvedValueOnce({ isNone: true });
  await act(async () => current().update());
  expect(current()).toMatchObject({ data: null, isLoading: false });
  expect(api.readLocks).toHaveBeenCalledTimes(2);
});

it("keeps confirmed amounts on a failed silent refresh but clears an initial failure", async () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  await show("alice");
  const previous = current().data;
  const pending = Promise.withResolvers();
  api.readLocks.mockReturnValueOnce(pending.promise);
  await act(async () => current().update());
  expect(current()).toMatchObject({ data: previous, isLoading: false });
  await act(async () => pending.reject(new Error("offline")));
  expect(current().data).toBe(previous);
  api.vesting.mockRejectedValueOnce(new Error("unavailable"));
  await show("bob");
  expect(current()).toMatchObject({ data: null, isLoading: false });
  expect(report).toHaveBeenCalledTimes(2);
});

const waiting = { data: null, isLoading: true };
it("waits for vesting storage and ignores errors from a disconnected API", async () => {
  const old = Promise.withResolvers();
  api.vesting.mockReturnValueOnce(old.promise);
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  await show("alice");
  api = { query: {} };
  expect(await show("alice")).toMatchObject(waiting);
  await act(async () => current().update());
  api = connection();
  await show("alice");
  await act(async () => old.reject(new Error("disconnected")));
  expect(report).not.toHaveBeenCalled();
  expect(current().data.unlockable).toBe("20");
});

it("hides the balance before effects on address, API, height or readiness changes", async () => {
  await show("alice");
  expect(await show("bob")).toMatchObject(waiting);
  expect(current().data).toMatchObject({ account: "bob", unlockable: "10" });
  api = connection();
  expect(await show("bob")).toMatchObject(waiting);
  latestHeight = 25;
  expect(await show("bob")).toMatchObject(waiting);
  expect(current().data.unlockable).toBe("20");
  latestHeight = null;
  expect(await show("bob")).toMatchObject(waiting);
  latestHeight = 0;
  await show("alice");
  expect(current().data).toMatchObject({
    totalLockedNow: "100",
    unlockable: "0",
  });
  expect(await show(null)).toMatchObject(waiting);
  api = null;
  expect(await show("alice")).toMatchObject(waiting);
});

it.each(["initial", "refresh"])(
  "rejects a late %s lock read from Alice after Bob has settled",
  async (mode) => {
    const old = Promise.withResolvers();
    if (mode === "refresh") await show("alice");
    api.readLocks.mockReturnValueOnce(old.promise);
    if (mode === "refresh") await act(async () => current().update());
    else await show("alice");
    const updateAlice = current().update;
    await show("bob");
    const before = api.vesting.mock.calls.length;
    await act(async () => old.resolve(locks(100n)));
    expect(current().data).toMatchObject({ account: "bob", unlockable: "10" });
    await act(async () => updateAlice());
    expect(api.vesting).toHaveBeenCalledTimes(before);
  },
);

it("does not start lock reads or honor old callbacks across A → B → A", async () => {
  const old = Promise.withResolvers();
  api.vesting.mockReturnValueOnce(old.promise);
  await show("alice");
  const update = current().update;
  await show("bob");
  await show("alice");
  await act(async () => old.resolve(option));
  await act(async () => update());
  expect(api.readLocks.mock.calls).toEqual([["bob"], ["alice"]]);
  expect(api.vesting).toHaveBeenCalledTimes(3);
});

it("accepts only the last refresh and ignores late failures after unmount", async () => {
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  const old = Promise.withResolvers();
  const last = Promise.withResolvers();
  await show("alice");
  api.readLocks
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce(locks(80n))
    .mockReturnValueOnce(last.promise);
  await act(async () => current().update());
  await act(async () => current().update());
  await act(async () => old.resolve(locks(100n)));
  expect(current().data.unlockable).toBe("0");
  await act(async () => current().update());
  act(() => root.render(null));
  await act(async () => last.reject(new Error("late")));
  expect(report).not.toHaveBeenCalled();
});
