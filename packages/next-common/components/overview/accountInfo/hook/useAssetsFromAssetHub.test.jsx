// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { expect, it, vi } from "vitest";
import useAssetsFromAssetHub from "./useAssetsFromAssetHub";

let address;
const multi = vi.fn();
const api = { query: { assets: { account: { multi } } } };
const metadata = [{ assetId: 42 }];
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubApi: () => api,
}));
vi.mock("../context/assetHubMetadataContext", () => ({
  useAssetHubMetadata: () => metadata,
}));

it("only subscribes while the overview has an address and never attributes the old balance to a new account", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  const unsubscribe = vi.fn();
  multi.mockResolvedValue(unsubscribe);
  let renders;
  function Probe() {
    renders.push(useAssetsFromAssetHub());
    return null;
  }
  async function show(account) {
    address = account;
    renders = [];
    await act(async () => root.render(<Probe />));
  }
  try {
    await show(null);
    expect(multi).not.toHaveBeenCalled();
    await show("alice");
    const [keys, update] = multi.mock.calls[0];
    expect(keys).toEqual([[42, "alice"]]);
    act(() =>
      update([
        { unwrap: () => ({ balance: 123n, status: { isFrozen: false } }) },
      ]),
    );
    expect(renders.at(-1)).toEqual([
      { assetId: 42, balance: "123", transferrable: "123" },
    ]);
    act(() =>
      update([{ unwrap: () => ({ balance: 9n, status: { isFrozen: true } }) }]),
    );
    expect(renders.at(-1)).toEqual([
      { assetId: 42, balance: "9", transferrable: 0 },
    ]);
    act(() =>
      update([
        { unwrap: () => ({ balance: 0n, status: { isFrozen: false } }) },
      ]),
    );
    expect(renders.at(-1)).toEqual([]);
    await show("bob");
    expect(renders[0]).toBeNull();
    await show("");
    expect(multi).toHaveBeenCalledTimes(2);
    expect(unsubscribe).toHaveBeenCalledTimes(2);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
