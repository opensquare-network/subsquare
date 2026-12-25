// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { expect, it, vi } from "vitest";
import { useAssetHubApi } from "next-common/hooks/chain/useAssetHubApi";
import { ForeignAssetMetadataProvider } from "./context/foreignAssetMetadata";
import SubscribedForeignAssetsList from "./subscribedForeignAssetsList";
import useSubscribeMultiForeignAssetAccounts from "./useSubscribeMultiForeignAssetAccounts";

vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubApi: vi.fn(),
}));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/utils/consts/foreignAssets", () => ({
  foreignAssetInfo: {},
}));
vi.mock("./context/assetHubTabsProvider", () => ({
  useAssetCount: () => [{}, vi.fn()],
}));
vi.mock("./useSubscribeMultiForeignAssetAccounts", () => ({
  default: vi.fn(() => ({})),
}));
vi.mock("./dynamicForeignAssetsTable", () => ({
  default: ({ loading, noDataText }) =>
    loading ? "loading" : noDataText ?? "empty",
}));

it("drops old subscription keys immediately and distinguishes failed metadata from an empty list", async () => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  async function show(entries) {
    useAssetHubApi.mockReturnValue({
      query: { foreignAssets: { metadata: { entries } } },
    });
    await act(async () =>
      root.render(
        <ForeignAssetMetadataProvider>
          <SubscribedForeignAssetsList address="alice" />
        </ForeignAssetMetadataProvider>,
      ),
    );
  }
  try {
    const storageLocation = { hash: "old", toJSON: () => ({}) };
    const token = { toHuman: () => "OLD" };
    await show(async () => [
      [
        { args: [storageLocation] },
        {
          symbol: token,
          name: token,
          decimals: { toNumber: () => 6 },
          isFrozen: { toJSON: () => false },
        },
      ],
    ]);
    expect(useSubscribeMultiForeignAssetAccounts).toHaveBeenLastCalledWith(
      [expect.objectContaining({ storageLocation })],
      "alice",
    );
    useSubscribeMultiForeignAssetAccounts.mockClear();
    const pending = Promise.withResolvers();
    const load = vi
      .fn()
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValue([]);
    await show(load);
    expect(useSubscribeMultiForeignAssetAccounts).toHaveBeenNthCalledWith(
      1,
      null,
      "alice",
    );
    expect(container.textContent).toBe("loading");
    await act(async () => {
      pending.reject(new Error("offline"));
    });
    expect(container.textContent).toContain("Failed to load foreign assets");
    expect(container.querySelector("button").textContent).toBe("Retry");
    await act(async () => container.querySelector("button").click());
    expect(load).toHaveBeenCalledTimes(2);
    expect(container.textContent).toBe("empty");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
