// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  HydrationSDKProvider,
  useHydrationSDKContext,
} from "next-common/hooks/ecoAssets/hydration/context/hydrationSDKContext";
import ProfileHydrationAssets from "./index";
import ProfileHydrationAssetsTab from "./assetsTab";

const state = vi.hoisted(() => ({
  create: vi.fn(),
  init: vi.fn(),
  read: vi.fn(),
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ endpoints: state.endpoints }),
}));
vi.mock("next-common/utils/consts/chains", () => ({
  default: { hydradx: "hydradx" },
}));
vi.mock("@polkadot/api", () => ({
  ApiPromise: { create: state.create },
  WsProvider: class {
    disconnect = vi.fn();
    constructor(endpoints) {
      this.endpoints = endpoints;
      state.providers.push(this);
    }
  },
}));
vi.mock("@galacticcouncil/sdk", () => ({ createSdkContext: state.init }));
vi.mock("next-common/hooks/ecoAssets/hydration", () => ({
  default: state.read,
}));
vi.mock("next-common/hooks/ecoAssets/hydration/useHydrationAssetsList", () => ({
  default: state.read,
}));
vi.mock("./useSupportHydrationAssets", () => ({ default: () => true }));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => "Alice",
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/styled/containers/greyPanel", () => ({
  GreyPanel: "div",
}));
vi.mock("next-common/components/styled/containers/titleContainer", () => ({
  TitleContainer: "div",
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: "div",
}));
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: "div",
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/user", () => ({ AddressUser: () => null }));
vi.mock("next-common/components/loading", () => ({ default: () => "Loading" }));
vi.mock("next-common/components/noData", () => ({ default: () => "Empty" }));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => `$${value}`,
}));
vi.mock("next-common/components/icons/assetIcon", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/assethubMigrationAssets/dynamicAssetsTable",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/utils", () => ({}));

let container, root, current, api, sdk;
function Probe() {
  current = useHydrationSDKContext();
  return null;
}
const render = (
  element = (
    <HydrationSDKProvider>
      <Probe />
    </HydrationSDKProvider>
  ),
) => act(async () => root.render(element));
const leave = () => render(null);
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  state.providers = [];
  state.endpoints = [{ url: "wss://node.test" }];
  api = { disconnect: vi.fn() };
  sdk = { destroy: vi.fn() };
  state.create.mockResolvedValue(api);
  state.init.mockResolvedValue(sdk);
  state.read.mockReturnValue({ balance: "12", assets: [], isLoading: false });
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([ProfileHydrationAssets, ProfileHydrationAssetsTab])(
  "blocks %s reads until retry succeeds",
  async (Profile) => {
    state.create.mockRejectedValueOnce(new Error("offline"));
    await render(<Profile />);
    expect(container.textContent).not.toMatch(/Loading|Empty|\$/);
    expect(container.querySelector('[role="alert"]').textContent).toMatch(
      /Hydration/,
    );
    expect(state.read).not.toHaveBeenCalled();
    const next = Promise.withResolvers();
    state.create.mockReturnValueOnce(next.promise);
    await act(async () => container.querySelector("button").click());
    expect(container.textContent).toContain("Loading");
    await act(async () => next.resolve(api));
    expect(container.textContent).toContain("$12");
    expect(state.read).toHaveBeenCalledWith("Alice");
  },
);

it.each([undefined, [], [{ url: " " }, null]])(
  "re-reads missing endpoints (%j) on retry",
  async (endpoints) => {
    state.endpoints = endpoints;
    await render();
    expect(current).toMatchObject({
      api: null,
      sdk: null,
      error: expect.anything(),
      isInitializing: false,
    });
    expect(state.providers).toHaveLength(0);
    state.endpoints = [{ url: "wss://retry.test" }];
    await act(async () => current.retry());
    expect(state.providers[0].endpoints).toEqual(["wss://retry.test"]);
    expect(current).toMatchObject({
      api,
      sdk,
      error: null,
      isInitializing: false,
    });
  },
);

it("surfaces API failure and releases the pending provider even if disconnect rejects", async () => {
  state.create.mockImplementationOnce(async ({ provider }) => {
    provider.disconnect.mockRejectedValue(new Error("close"));
    throw new Error("offline");
  });
  await render();
  expect(state.providers[0].disconnect).toHaveBeenCalledTimes(1);
  expect(state.create).toHaveBeenCalledWith(
    expect.objectContaining({ throwOnConnect: true }),
  );
  expect(state.init).not.toHaveBeenCalled();
  expect(current.error).toBeTruthy();
  await act(async () => current.retry());
  expect(current.sdk).toBe(sdk);
  expect(state.providers[0].disconnect).toHaveBeenCalledTimes(1);
});

it("closes the API on SDK failure and only destroys the successful retry on leave", async () => {
  const failed = { disconnect: vi.fn() };
  state.create.mockResolvedValueOnce(failed);
  state.init.mockRejectedValueOnce(new Error("sdk"));
  await render();
  expect(failed.disconnect).toHaveBeenCalledTimes(1);
  expect(current).toMatchObject({
    error: expect.anything(),
    sdk: null,
    api: null,
    isInitializing: false,
  });
  await act(async () => current.retry());
  expect(current.sdk).toBe(sdk);
  expect(failed.disconnect).toHaveBeenCalledTimes(1);
  expect(api.disconnect).not.toHaveBeenCalled();
  await leave();
  expect(api.disconnect).toHaveBeenCalledTimes(1);
  expect(sdk.destroy).toHaveBeenCalledTimes(1);
});

it("closes the provider before API readiness and never initializes a late API", async () => {
  const late = Promise.withResolvers();
  state.create.mockReturnValueOnce(late.promise);
  await render();
  await leave();
  expect(state.providers[0].disconnect).toHaveBeenCalledTimes(1);
  await act(async () => late.resolve(api));
  expect(state.init).not.toHaveBeenCalled();
  expect(api.disconnect).toHaveBeenCalledTimes(1);
});

it("times out an unready connection and isolates its late API from the retry", async () => {
  const late = Promise.withResolvers();
  const old = { disconnect: vi.fn() };
  state.create.mockReturnValueOnce(late.promise);
  await render();
  await act(async () => vi.advanceTimersByTimeAsync(30000));
  expect(current).toMatchObject({
    error: expect.anything(),
    isInitializing: false,
  });
  expect(state.providers[0].disconnect).toHaveBeenCalledTimes(1);
  await act(async () => current.retry());
  await act(async () => late.resolve(old));
  expect(current.api).toBe(api);
  expect(old.disconnect).toHaveBeenCalledTimes(1);
  expect(state.init.mock.calls).toEqual([[api]]);
});

it.each(["leave", "timeout"])(
  "destroys a late SDK after %s without closing its API twice",
  async (mode) => {
    const late = Promise.withResolvers();
    state.init.mockReturnValueOnce(late.promise);
    await render();
    if (mode === "leave") await leave();
    else await act(async () => vi.advanceTimersByTimeAsync(30000));
    expect(api.disconnect).toHaveBeenCalledTimes(1);
    await act(async () => late.resolve(sdk));
    expect(sdk.destroy).toHaveBeenCalledTimes(1);
    expect(api.disconnect).toHaveBeenCalledTimes(1);
    expect(current.sdk).toBeNull();
  },
);

it("clears the timeout on success and handles rejected teardown", async () => {
  await render();
  await act(async () => vi.advanceTimersByTimeAsync(60000));
  expect(current.sdk).toBe(sdk);
  expect(api.disconnect).not.toHaveBeenCalled();
  api.disconnect.mockRejectedValue(new Error("close"));
  sdk.destroy.mockImplementation(() => {
    throw new Error("destroy");
  });
  await leave();
  expect(api.disconnect).toHaveBeenCalledTimes(1);
  expect(sdk.destroy).toHaveBeenCalledTimes(1);
  expect(state.providers[0].disconnect).toHaveBeenCalledTimes(1);
});
