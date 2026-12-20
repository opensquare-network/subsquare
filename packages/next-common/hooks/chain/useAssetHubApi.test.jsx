// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ApiContext, RpcChainContext } from "next-common/context/api/scope";
import PapiContext from "next-common/context/papi";
import { getPapi } from "next-common/services/chain/papi";
import { getChainApi } from "next-common/utils/getChainApi";
import { useChain } from "next-common/context/chain";
import {
  useAssetHubApi,
  useAssetHubPapi,
  useAssetHubPapiConnection,
} from "./useAssetHubApi";
import useChainApi from "./useChainApi";

const hub = "polkadot-assethub";
vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("next-common/context/papi", () => ({
  default: React.createContext(null),
}));
vi.mock("next-common/services/chain/papi", () => ({ getPapi: vi.fn() }));
vi.mock("next-common/utils/getChainApi", () => ({ getChainApi: vi.fn() }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({
    assethubMigration: { timestamp: 100 },
    endpoints: [{ url: "hub-a" }, { url: "hub-b" }],
    relayChainEndpoints: [{ url: "relay" }],
  }),
}));

let root, legacy, session, other, relay;
function AssetHub() {
  legacy = useAssetHubApi();
  session = useAssetHubPapiConnection();
  return null;
}
function SecondConsumer() {
  other = useAssetHubPapi();
  return null;
}
function Relay() {
  relay = useChainApi("polkadot");
  return null;
}
function page(children, chain, api = null, papi = null) {
  return (
    <RpcChainContext.Provider value={chain}>
      <ApiContext.Provider value={api}>
        <PapiContext.Provider value={papi}>{children}</PapiContext.Provider>
      </ApiContext.Provider>
    </RpcChainContext.Provider>
  );
}
async function show(view) {
  await act(async () => root.render(view));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  useChain.mockReturnValue("polkadot");
  getChainApi.mockImplementation(async ([url]) => ({
    url,
    disconnect: vi.fn(),
  }));
  getPapi.mockImplementation(() => ({ api: {}, client: { destroy: vi.fn() } }));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.resetAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("does not open an Asset Hub connection for a standalone network", async () => {
  useChain.mockReturnValue("polkadex");
  await show(<AssetHub />);
  expect(legacy).toBeNull();
  expect(session.api).toBeNull();
  expect(getChainApi).not.toHaveBeenCalled();
  expect(getPapi).not.toHaveBeenCalled();
});

it("follows both selected clients, including downtime, while a Relay request stays independent", async () => {
  const children = (
    <>
      <AssetHub />
      <Relay />
    </>
  );
  const selected = { disconnect: vi.fn() };
  const parent = { rpcChain: hub, api: {}, client: { destroy: vi.fn() } };
  await show(page(children, hub, selected, parent));
  expect(legacy).toBe(selected);
  expect(session.api).toBe(parent.api);
  expect(session.client).toBe(parent.client);
  expect(relay.url).toBe("relay");
  await show(page(children, hub));
  expect(legacy).toBeNull();
  expect(session.api).toBeNull();
  expect(session.client).toBeNull();
  expect(relay.url).toBe("relay");
  expect(getPapi).not.toHaveBeenCalled();
  expect(getChainApi.mock.calls.map(([urls]) => urls)).toEqual([["relay"]]);
  expect(selected.disconnect).not.toHaveBeenCalled();
  expect(parent.client.destroy).not.toHaveBeenCalled();
});

it("shares one auxiliary PAPI pair without inheriting an outer Hub lock and keeps XCM methods", async () => {
  const parent = { rpcChain: hub, api: {}, client: { destroy: vi.fn() } };
  const nested = (children) => page(children, "polkadot-people", null, parent);
  await show(
    nested(
      <>
        <AssetHub />
        <SecondConsumer />
      </>,
    ),
  );
  expect(getPapi).toHaveBeenCalledExactlyOnceWith(["hub-a", "hub-b"]);
  expect(session.api).toBe(getPapi.mock.results[0].value.api);
  expect(session.client).toBe(getPapi.mock.results[0].value.client);
  expect(other).toBe(session.api);
  const { client } = session;
  const [urls, runtime] = getChainApi.mock.calls[0];
  expect(urls).toEqual(["hub-a", "hub-b"]);
  expect(runtime.XcmPaymentApi[0].methods.query_delivery_fees).toBeDefined();
  await show(
    nested(
      <>
        <AssetHub />
      </>,
    ),
  );
  expect(client.destroy).not.toHaveBeenCalled();
  await show(null);
  expect(client.destroy).toHaveBeenCalledOnce();
  expect(legacy.disconnect).toHaveBeenCalledOnce();
  expect(parent.client.destroy).not.toHaveBeenCalled();
});

it("retries failed auxiliary creation and shares the recovered pair", async () => {
  vi.useFakeTimers();
  getPapi.mockImplementationOnce(() => {
    throw new Error("offline");
  });
  await show(
    <>
      <SecondConsumer />
      <AssetHub />
    </>,
  );
  expect(getPapi).toHaveBeenCalledOnce();
  expect(other).toBeNull();
  await act(async () => vi.advanceTimersByTimeAsync(30000));
  expect(getPapi).toHaveBeenCalledTimes(2);
  expect(session.client).toBe(getPapi.mock.results[1].value.client);
  expect(other).toBe(session.api);
});
