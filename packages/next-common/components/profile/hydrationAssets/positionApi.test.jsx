// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { RPC_CONNECT_TIMEOUT } from "next-common/services/chain/rpcTimeout";

const state = vi.hoisted(() => ({ connect: vi.fn() }));
vi.mock("next-common/utils/getChainApi", () => ({
  getChainApi: state.connect,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ endpoints: state.endpoints }),
}));
vi.mock("next-common/utils/consts/chains", () => ({
  default: { hydradx: "hydradx" },
}));
vi.mock(
  "next-common/hooks/ecoAssets/hydration/context/hydrationSDKContext",
  () => ({
    HydrationSDKProvider: ({ children }) => children,
    useHydrationSDK: () => state.sdk,
    useHydrationApi: () => state.catalogApi,
  }),
);
vi.mock("@galacticcouncil/sdk", () => ({ findNestedKey: vi.fn() }));
vi.mock("./useSupportHydrationAssets", () => ({ default: () => true }));
vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => "A",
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

function makeApi() {
  return {
    disconnect: vi.fn(),
    registry: { register: vi.fn() },
    consts: {
      omnipool: { nftCollectionId: 1 },
      omnipoolLiquidityMining: { nftCollectionId: 2 },
      xykLiquidityMining: { nftCollectionId: 3 },
    },
    query: { uniques: { account: { entries: vi.fn(async () => []) } } },
  };
}

let root, container, api, Card, useHydrationApi, getHydrationApi;
function TreasuryConsumer() {
  state.treasuryApi = useHydrationApi();
  return null;
}
const render = (element = <Card />) => act(async () => root.render(element));
const retry = () => act(async () => container.querySelector("button").click());

beforeEach(async () => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.resetModules();
  ({ default: Card } = await import("./index"));
  ({ useHydrationApi } = await import(
    "next-common/hooks/chain/useHydrationApi"
  ));
  ({ getHydrationApi } = await import("next-common/utils/hydration"));
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  api = makeApi();
  state.connect.mockResolvedValue(api);
  state.endpoints = [{ url: "wss://node.test" }];
  state.sdk = {
    api: {
      aave: { getSummary: vi.fn(async () => ({ totalDebt: "300000000" })) },
    },
    ctx: { pool: { syncRegistry: vi.fn() } },
    client: {
      asset: {
        getOnChainAssets: vi.fn(async () => [
          { id: "10", type: "Token", decimals: 0 },
        ]),
      },
      balanceV2: { getTokenBalance: async () => ({ total: "40" }) },
    },
  };
  state.catalogApi = {
    disconnect: vi.fn(),
    query: {
      xyk: {
        shareToken: { entries: async () => [] },
        poolAssets: { entries: async () => [] },
      },
    },
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shares one cold API with treasury readers and closes only after the final release", async () => {
  const pending = Promise.withResolvers();
  state.connect.mockReturnValue(pending.promise);
  await render(
    <>
      <TreasuryConsumer />
      <Card />
    </>,
  );
  expect(state.connect).toHaveBeenCalledTimes(1);
  expect(state.treasuryApi).toBeNull();
  await act(async () => pending.resolve(api));
  expect(state.treasuryApi).toBe(api);
  expect(container.textContent).toContain("$37");
  expect(api.query.uniques.account.entries).toHaveBeenCalledTimes(3);
  expect(api.registry.register).toHaveBeenCalledTimes(3);
  expect(
    Object.assign(
      {},
      ...api.registry.register.mock.calls.map(([types]) => types),
    ),
  ).toMatchObject({
    PalletCurrenciesRpcRuntimeApiAccountData: { free: "Balance" },
    CurrenciesApi: {
      account: { type: "PalletCurrenciesRpcRuntimeApiAccountData" },
    },
    OmnipoolLMDeposit: { shares: "u128", ammPoolId: "u32" },
    XykLMDeposit: { shares: "u128", ammPoolId: "AccountId" },
  });
  await render(<TreasuryConsumer />);
  expect(api.disconnect).not.toHaveBeenCalled();
  await render(null);
  expect(api.disconnect).toHaveBeenCalledTimes(1);
  expect(state.catalogApi.disconnect).not.toHaveBeenCalled();
});

it("surfaces rejection as a position error and retries for all readers without rereading debt or catalog", async () => {
  const next = Promise.withResolvers();
  state.connect
    .mockRejectedValueOnce(new Error("offline"))
    .mockReturnValueOnce(next.promise);
  await render(
    <>
      <TreasuryConsumer />
      <Card />
    </>,
  );
  expect(container.textContent).not.toMatch(/Loading|Empty|debt|catalog|\$/i);
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /position/i,
  );
  await retry();
  expect(container.textContent).toContain("Loading");
  await act(async () => next.resolve(api));
  expect(container.textContent).toContain("$37");
  expect(state.treasuryApi).toBe(api);
  expect(state.connect).toHaveBeenCalledTimes(2);
  expect(state.sdk.api.aave.getSummary).toHaveBeenCalledTimes(1);
  expect(state.sdk.client.asset.getOnChainAssets).toHaveBeenCalledTimes(1);
});

it("retries failed position reads on the connected API without refreshing the wallet", async () => {
  const pending = Promise.withResolvers();
  api.query.uniques.account.entries.mockRejectedValueOnce(
    new Error("NFT read"),
  );
  const balance = vi.spyOn(state.sdk.client.balanceV2, "getTokenBalance");
  await render();
  expect(container.textContent).not.toMatch(/Loading|Empty|\$/i);
  expect(container.querySelector("[role=alert]")?.textContent).toMatch(
    /position/i,
  );
  api.query.uniques.account.entries.mockReturnValueOnce(pending.promise);
  await retry();
  expect(container.textContent).toContain("Loading");
  await act(async () => pending.resolve([]));
  expect(container.textContent).toContain("$37");
  expect(state.connect).toHaveBeenCalledTimes(1);
  expect(api.disconnect).not.toHaveBeenCalled();
  expect(state.sdk.api.aave.getSummary).toHaveBeenCalledTimes(1);
  expect(state.sdk.client.asset.getOnChainAssets).toHaveBeenCalledTimes(1);
  expect(balance).toHaveBeenCalledTimes(1);
});

it("aborts a timed-out transport and ignores its late API after retry", async () => {
  const pending = Promise.withResolvers();
  state.connect.mockReturnValueOnce(pending.promise);
  await render();
  expect(container.textContent).toContain("Loading");
  await act(async () => vi.advanceTimersByTimeAsync(RPC_CONNECT_TIMEOUT));
  expect(container.textContent).toMatch(/position/i);
  expect(state.connect.mock.calls[0][2].aborted).toBe(true);
  await retry();
  const late = makeApi();
  await act(async () => pending.resolve(late));
  expect(late.disconnect).toHaveBeenCalledTimes(1);
  expect(late.registry.register).not.toHaveBeenCalled();
  expect(api.disconnect).not.toHaveBeenCalled();
  expect(container.textContent).toContain("$37");
});

it("keeps a separate debt retry when both reads fail", async () => {
  state.connect.mockRejectedValueOnce(new Error("offline"));
  const debt = state.sdk.api.aave.getSummary;
  debt.mockRejectedValueOnce(new Error("debt"));
  await render();
  expect(container.textContent).toMatch(/position/i);
  await retry();
  expect(container.textContent).toMatch(/debt/i);
  expect(debt).toHaveBeenCalledTimes(1);
  await retry();
  expect(state.connect).toHaveBeenCalledTimes(2);
  expect(container.textContent).toContain("$37");
});

it("cancels pending work only on last unmount and handles late cleanup failure", async () => {
  const pending = Promise.withResolvers();
  state.connect.mockReturnValueOnce(pending.promise);
  await render(
    <>
      <TreasuryConsumer />
      <Card />
    </>,
  );
  const signal = state.connect.mock.calls[0][2];
  await render(<TreasuryConsumer />);
  expect(signal.aborted).toBe(false);
  await render(null);
  expect(signal.aborted).toBe(true);
  await render();
  const late = makeApi();
  late.disconnect.mockRejectedValue(new Error("close"));
  await act(async () => pending.resolve(late));
  expect(late.disconnect).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain("$37");
});

it("rechecks missing endpoints and discards a partially registered API", async () => {
  state.endpoints = [{ url: " " }];
  await render();
  expect(container.textContent).toMatch(/position/i);
  expect(state.connect).not.toHaveBeenCalled();
  state.endpoints = [{ url: "wss://new.test" }];
  const broken = makeApi();
  broken.registry.register.mockImplementationOnce(() => {
    throw new Error("registry");
  });
  state.connect.mockResolvedValueOnce(broken);
  await retry();
  expect(broken.disconnect).toHaveBeenCalledTimes(1);
  expect(container.textContent).toMatch(/position/i);
  await retry();
  expect(container.textContent).toContain("$37");
  expect(state.connect.mock.lastCall[0]).toEqual(["wss://new.test"]);
});

it("retains the shared API for direct callers after the last hook leaves", async () => {
  const pending = Promise.withResolvers();
  state.connect.mockReturnValue(pending.promise);
  await render(<TreasuryConsumer />);
  const direct = getHydrationApi();
  const another = getHydrationApi();
  await render(null);
  pending.resolve(api);
  expect(await direct).toBe(api);
  expect(await another).toBe(api);
  expect(await getHydrationApi()).toBe(api);
  expect(state.connect).toHaveBeenCalledTimes(1);
  expect(api.disconnect).not.toHaveBeenCalled();
});

it("evicts a rejected direct initialization so a later call can retry", async () => {
  state.connect.mockRejectedValueOnce(new Error("offline"));
  await expect(getHydrationApi()).rejects.toThrow("offline");
  expect(await getHydrationApi()).toBe(api);
  expect(state.connect).toHaveBeenCalledTimes(2);
});
