// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SubscribedAssetsList from "./subscribedAssetsList";
import SubscribedForeignAssetsList from "./subscribedForeignAssetsList";

import { AssetHubTabsProvider } from "./context/assetHubTabsProvider";
import AssetHubTabs from "./tabs";
const known = [{ assetId: 8 }, { assetId: 42 }, { assetId: 4 }];

function table({ assets, loading, noDataText }) {
  return (
    <main>
      {loading ? "waiting" : assets.length ? "loaded" : noDataText ?? "empty"}
    </main>
  );
}
const ordinary = vi.fn();
const foreign = vi.fn();
const api = {
  query: {
    assets: { account: { multi: ordinary } },
    foreignAssets: { account: { multi: foreign } },
  },
};
let root, metadata, host, node;

vi.mock("next-common/context/api", () => ({ useContextApi: () => node }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("./known", () => ({ useKnownAssetHubAssets: () => known }));
vi.mock("next-common/utils/consts/foreignAssets", () => ({
  foreignAssetInfo: { B: {}, unknown: {}, A: {} },
}));
vi.mock("./context/assetMetadata", () => ({ default: () => metadata }));
vi.mock("./context/foreignAssetMetadata", () => ({ default: () => metadata }));
vi.mock("./dynamicAssetsTable", () => ({ default: (props) => table(props) }));
vi.mock("./dynamicForeignAssetsTable", () => ({
  default: (props) => table(props),
}));

const account = (balance, isFrozen = false) => ({
  unwrap: () => ({ balance, status: { isFrozen } }),
});
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  node = api;
  host = document.createElement("div");
  root = createRoot(host);
  ordinary.mockResolvedValue(vi.fn());
  foreign.mockResolvedValue(vi.fn());
});
afterEach(() => {
  act(() => root.unmount());
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

vi.mock("next-common/components/tabs/list", () => ({
  default: ({ tabs }) => <header>{tabs[0].label}</header>,
}));
const count = () => host.querySelector("header").textContent;
const render = (address, kind = "assets") => {
  const Component =
    kind === "assets" ? SubscribedAssetsList : SubscribedForeignAssetsList;
  return act(async () =>
    root.render(
      <AssetHubTabsProvider>
        <AssetHubTabs address={address} assetKind={kind}>
          <Component address={address} />
        </AssetHubTabs>
      </AssetHubTabsProvider>,
    ),
  );
};

it.each(["assets", "foreignAssets"])(
  "isolates %s counts and retries a failed subscription without changing address",
  async (kind) => {
    const multi = kind === "assets" ? ordinary : foreign;
    metadata = {
      data: [{ assetId: 1, storageLocation: { hash: "x" } }],
      loading: false,
    };
    await render("Alice", kind);
    expect(count()).toBe("Assets-");
    const old = multi.mock.calls[0][1];
    act(() => old([account(30n)]));
    expect(count()).toBe("Assets1");
    await render("Bob", kind);
    expect(count()).toBe("Assets-");
    act(() => old([account(9n)]));
    expect(count()).toBe("Assets-");
    act(() => multi.mock.calls[1][1]([{ isNone: true }]));
    expect(count()).toBe("Assets0");
    multi.mockRejectedValueOnce(new Error("offline"));
    node = { ...api };
    await render("Bob", kind);
    expect(count()).toBe("Assets-");
    expect(host.textContent).toContain("Retry");
    await act(async () => host.querySelector("button").click());
    expect(host.textContent).toContain("waiting");
    expect(count()).toBe("Assets-");
    act(() => multi.mock.calls[3][1]([account(50n, true)]));
    expect(count()).toBe("Assets1");
    expect(host.textContent).toContain("loaded");
    expect(multi).toHaveBeenCalledTimes(4);
  },
);

it("clears the count when the same address switches asset type", async () => {
  metadata = {
    data: [{ assetId: 1, storageLocation: { hash: "x" } }],
    loading: false,
  };
  await render("Alice");
  act(() => ordinary.mock.calls[0][1]([account(1n)]));
  expect(count()).toBe("Assets1");
  await render("Alice", "foreignAssets");
  expect(count()).toBe("Assets-");
  act(() => foreign.mock.calls[0][1]([account(0n)]));
  expect(count()).toBe("Assets0");
});

it("uses the proxied account for asset totals without changing the transfer account", async () => {
  metadata = {
    data: [{ assetId: 1, storageLocation: { hash: "x" } }],
    loading: false,
  };
  await act(async () =>
    root.render(
      <AssetHubTabsProvider>
        <AssetHubTabs
          address="signer"
          assetAddress="proxy"
          assetKind="foreignAssets"
        >
          <SubscribedForeignAssetsList address="proxy" />
        </AssetHubTabs>
      </AssetHubTabsProvider>,
    ),
  );
  expect(foreign.mock.calls[0][0][0][1]).toBe("proxy");
  act(() => foreign.mock.calls[0][1]([account(10n)]));
  expect(count()).toBe("Assets1");
});
