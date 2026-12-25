// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import getAddressTrackDelegations from "./addressDelegations";
import useFetchProfileReferendaDelegations from "./index";

let api, root, renders, failed;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("./addressDelegations", () => ({ default: vi.fn() }));

function Profile({ address }) {
  const result = useFetchProfileReferendaDelegations(address);
  renders.push(result.delegations);
  failed = result.failed;
  return null;
}

async function show(address) {
  renders = [];
  await act(async () => root.render(<Profile address={address} />));
  return renders[0];
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = {};
  getAddressTrackDelegations.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("waits for the API, skips a missing address and loads an empty profile once", async () => {
  api = null;
  expect(await show("alice")).toBeNull();
  api = {};
  expect(await show(null)).toEqual([]);
  expect(getAddressTrackDelegations).not.toHaveBeenCalled();

  getAddressTrackDelegations.mockResolvedValue([]);
  expect(await show("alice")).toBeNull();
  expect(renders.at(-1)).toEqual([]);
  expect(await show("alice")).toEqual([]);
  expect(failed).toBe(false);
  expect(getAddressTrackDelegations).toHaveBeenCalledExactlyOnceWith(
    api,
    "alice",
  );
});

it.each(["address", "API"])(
  "hides rows on the first render after an %s change and ignores late replies",
  async (source) => {
    const firstApi = api;
    const pending = Promise.withResolvers();
    const first = [{ trackId: 1 }];
    const latest = [{ trackId: 2 }];
    getAddressTrackDelegations
      .mockResolvedValueOnce(first)
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce(latest);

    await show("alice");
    expect(renders.at(-1)).toBe(first);
    if (source === "API") api = { name: "replacement" };
    const address = source === "address" ? "bob" : "alice";
    expect(await show(address)).toBeNull();
    expect(getAddressTrackDelegations).toHaveBeenLastCalledWith(api, address);

    api = firstApi;
    expect(await show("alice")).toBeNull();
    expect(renders.at(-1)).toBe(latest);
    await act(async () => pending.resolve([{ trackId: 3 }]));
    expect(renders.at(-1)).toBe(latest);
  },
);

it("clears old rows when the API disconnects or the profile has no address", async () => {
  getAddressTrackDelegations.mockResolvedValue([{ trackId: 1 }]);
  await show("alice");
  api = null;
  expect(await show("alice")).toBeNull();
  api = {};
  await show("alice");
  expect(await show(null)).toEqual([]);
  expect(getAddressTrackDelegations).toHaveBeenCalledTimes(2);
});

it("settles a failed read without keeping the previous profile's rows", async () => {
  getAddressTrackDelegations
    .mockResolvedValueOnce([{ trackId: 1 }])
    .mockRejectedValueOnce(new Error("offline"));
  await show("alice");
  expect(await show("bob")).toBeNull();
  expect(renders.at(-1)).toBeNull();
  expect(failed).toBe(true);
});
