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
