// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createClient } from "polkadot-api";
import { RPC_CONNECT_TIMEOUT } from "next-common/services/chain/rpcTimeout";
import { getCachedMetadata } from "next-common/utils/papi/getCachedMetadata";
import { metadata, unifyMetadata } from "@polkadot-api/substrate-bindings";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import {
  MigrationConditionalPapiProvider,
  useConditionalContextPapi,
} from "../migration/conditionalPapi";
import PapiContext, { PapiProvider, useContextPapi } from "./index";
import { RpcChainContext } from "../api/scope";

let root, endpoint, current;
const settings = {
  endpoints: [{ url: "hub" }],
  relayChainEndpoints: [{ url: "relay" }],
  assethubMigration: { timestamp: 100 },
};
vi.mock("react-redux", () => ({ useSelector: () => endpoint }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => settings,
}));
vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: "/referenda/1" }),
}));
vi.mock("next-common/utils/chain", () => ({
  isKusamaChain: () => false,
  getRelayChain: () => "polkadot",
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: vi.fn(),
}));
vi.mock("next-common/utils/papiMetadataCache", () => ({
  getMetadata: vi.fn(),
  setMetadata: vi.fn(),
}));
vi.mock("polkadot-api/ws", () => ({ getWsProvider: (url) => url }));
vi.mock("polkadot-api", () => ({ createClient: vi.fn() }));
vi.mock("@polkadot-api/substrate-bindings", () => ({
  metadata: { dec: vi.fn((raw) => raw) },
  unifyMetadata: vi.fn((data) => data),
}));

function clientFor(name) {
  const api = { name };
  const client = {
    getUnsafeApi: vi.fn(() => api),
    destroy: vi.fn(),
    _request: vi.fn().mockResolvedValue({
      pallets: [{ name, storage: { items: [{ name: "Balance" }] } }],
    }),
  };
  createClient.mockReturnValueOnce(client);
  return client;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Probe() {
  current = useContextPapi();
  return null;
}
async function select(url, blockHash, pathname) {
  endpoint = url;
  await act(async () =>
    root.render(
      <PapiProvider blockHash={blockHash} pathname={pathname}>
        <Probe />
      </PapiProvider>,
    ),
  );
}

it("shares initialized metadata with call decoders without another request", async () => {
  const client = clientFor("A");
  await select("A");
  const data = await getCachedMetadata(client);
  expect(data.pallets[0].name).toBe("A");
  expect(client._request).toHaveBeenCalledOnce();
});

it("exposes connecting, timeout and same-node retry without decoding the late reply", async () => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const slow = clientFor("A");
  const pending = Promise.withResolvers();
  slow._request.mockReturnValueOnce(pending.promise);
  await select("A");
  await act(async () => vi.advanceTimersByTimeAsync(RPC_CONNECT_TIMEOUT - 1));
  expect(current.connectionStatus).toBe("connecting");
  expect(current.client).toBeNull();
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(current.connectionStatus).toBe("error");
  expect(current.connectionError.message).toMatch(/timed out/);
  expect(slow._request.mock.calls[0][2].aborted).toBe(true);
  expect(slow.destroy).toHaveBeenCalledOnce();

  const next = clientFor("fresh");
  const retry = Promise.withResolvers();
  next._request.mockReturnValueOnce(retry.promise);
  await act(async () => current.retryConnection());
  expect(current.connectionStatus).toBe("connecting");
  expect(current.connectionError).toBeFalsy();
  await act(async () => retry.resolve({ pallets: [{ name: "fresh" }] }));
  expect(current.connectionStatus).toBe("ready");
  await act(async () => pending.resolve({ pallets: [{ name: "late" }] }));
  expect(metadata.dec).toHaveBeenCalledOnce();
  expect(current.client).toBe(next);
  expect(current.checkPallet("fresh")).toBe(true);
  expect(slow.destroy).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it("clears all endpoint data and disposes even a pending client before a late result arrives", async () => {
  const first = clientFor("A");
  const slow = clientFor("B");
  const latest = clientFor("C");
  const pending = Promise.withResolvers();
  slow._request.mockReturnValueOnce(pending.promise);
  await select("A");
  expect(current.checkPallet("A", "Balance")).toBe(true);
  await select("B");
  expect(current.api).toBeNull();
  expect(current.client).toBeNull();
  expect(current.checkPallet("A")).toBe(false);
  expect(first.destroy).toHaveBeenCalledTimes(1);
  await select("C");
  expect(slow.destroy).toHaveBeenCalledTimes(1);
  expect(slow._request.mock.calls[0][2]?.aborted).toBe(true);
  await act(async () => pending.resolve({ pallets: [{ name: "B" }] }));
  expect(metadata.dec).toHaveBeenCalledTimes(2);
  expect(current.client).toBe(latest);
  expect(current.api.name).toBe("C");
  expect(current.checkPallet("C", "Balance")).toBe(true);
  expect(current.checkPallet("B")).toBe(false);
  expect(latest.destroy).not.toHaveBeenCalled();
  await select(null);
  expect(current.api).toBeNull();
  expect(latest.destroy).toHaveBeenCalledTimes(1);
  expect(slow.destroy).toHaveBeenCalledTimes(1);
});

it("ignores an earlier connection to the same endpoint after a Strict Mode remount", async () => {
  endpoint = "A";
  const pending = Promise.withResolvers();
  const first = clientFor("old");
  first._request.mockReturnValueOnce(pending.promise);
  const active = clientFor("active");
  await act(async () =>
    root.render(
      <React.StrictMode>
        <PapiProvider>
          <Probe />
        </PapiProvider>
      </React.StrictMode>,
    ),
  );
  await act(async () => pending.resolve({ pallets: [] }));
  expect(current.client).toBe(active);
  expect(current.checkPallet("active")).toBe(true);
  expect(first.destroy).toHaveBeenCalledTimes(1);
  expect(active.destroy).not.toHaveBeenCalled();
  await act(async () => root.render(null));
  expect(active.destroy).toHaveBeenCalledTimes(1);
});

it("releases a pending client on unmount and ignores a late rejection", async () => {
  const pending = Promise.withResolvers();
  const client = clientFor("A");
  client._request.mockReturnValueOnce(pending.promise);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await select("A");
  await act(async () => root.render(null));
  expect(client.destroy).toHaveBeenCalledTimes(1);
  expect(client._request.mock.calls[0][2]?.aborted).toBe(true);
  await act(async () => pending.reject(new Error("disconnected")));
  expect(client.destroy).toHaveBeenCalledTimes(1);
  expect(log).not.toHaveBeenCalled();
});

it.each(["api", "request", "decode", "unify"])(
  "releases a client once after %s failure and can reconnect",
  async (stage) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failed = clientFor("A");
    const error = new Error(stage);
    const fail = () => {
      throw error;
    };
    if (stage === "api") failed.getUnsafeApi.mockImplementationOnce(fail);
    if (stage === "request") failed._request.mockRejectedValueOnce(error);
    if (stage === "decode") metadata.dec.mockImplementationOnce(fail);
    if (stage === "unify") unifyMetadata.mockImplementationOnce(fail);
    await select("A");
    expect(current.client).toBeNull();
    expect(current.connectionStatus).toBe("error");
    expect(current.connectionError).toBe(error);
    expect(failed.destroy).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
    const next = clientFor("B");
    await select("B");
    expect(current.client).toBe(next);
    expect(current.connectionStatus).toBe("ready");
    expect(current.connectionError).toBeFalsy();
    expect(failed.destroy).toHaveBeenCalledTimes(1);
  },
);

it("retries a failed global connection once on a new page and keeps pending and ready sessions", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const pending = Promise.withResolvers();
  clientFor("first")._request.mockReturnValueOnce(pending.promise);
  clientFor("second")._request.mockRejectedValueOnce(new Error("offline"));
  const ready = clientFor("ready");
  await select("A", null, "/terms");
  await select("A", null, "/scheduler");
  expect(createClient).toHaveBeenCalledOnce();
  await act(async () => pending.reject(new Error("failed")));
  await select("A", null, "/scheduler");
  expect(createClient).toHaveBeenCalledOnce();
  await select("A", null, "/preimages");
  expect(createClient).toHaveBeenCalledTimes(2);
  await select("A", null, "/delegation");
  await select("A", null, "/delegation/mine");
  expect(current.client).toBe(ready);
  expect(createClient).toHaveBeenCalledTimes(3);
});

it("changes the block view without reconnecting and releases the ready client on unmount", async () => {
  const client = clientFor("A");
  await select("A", "0x01");
  const raw = current.api.papi;
  await select("A", "0x02");
  expect(current.api.papi).toBe(raw);
  expect(current.api.blockHash).toBe("0x02");
  await select("A");
  expect(current.api).toBe(raw);
  expect(createClient).toHaveBeenCalledTimes(1);
  await act(async () => root.render(null));
  expect(client.destroy).toHaveBeenCalledTimes(1);
});

function CallProbe() {
  current = useConditionalContextPapi();
  return null;
}
async function showCall(indexer, parent) {
  await act(async () =>
    root.render(
      <RpcChainContext.Provider value={parent?.rpcChain}>
        <PapiContext.Provider value={parent}>
          <MigrationConditionalPapiProvider indexer={indexer}>
            <CallProbe />
          </MigrationConditionalPapiProvider>
        </PapiContext.Provider>
      </RpcChainContext.Provider>,
    ),
  );
}

it("reuses the selected Hub even with a custom endpoint outside the public list", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  const parentClient = { destroy: vi.fn() };
  const parentApi = { name: "parent" };
  await showCall(
    { blockHash: "new", blockTime: 110 },
    {
      rpcChain: "polkadot-assethub",
      endpoint: "custom",
      api: parentApi,
      client: parentClient,
    },
  );
  expect(createClient).not.toHaveBeenCalled();
  expect(current.client).toBe(parentClient);
  expect(current.api.papi).toBe(parentApi);
  expect(current.api.blockHash).toBe("new");
  await act(async () => root.render(null));
  expect(parentClient.destroy).not.toHaveBeenCalled();
});

it("isolates the old proposal from a disconnected Hub and never queries latest for a missing hash", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  const parent = {
    rpcChain: "polkadot-assethub",
    endpoint: "relay",
    api: null,
    client: null,
  };
  const relay = clientFor("relay");
  await showCall({ blockTime: 99, blockHash: "old" }, parent);
  expect(current.client).toBe(relay);
  expect(current.api.blockHash).toBe("old");
  expect(current.isMigratedHub).toBe(false);
  await showCall({ blockTime: 100, blockHash: "new" }, parent);
  expect(current.api).toBeNull();
  expect(current.isMigratedHub).toBe(true);
  expect(relay.destroy).toHaveBeenCalledOnce();
  await showCall({ blockTime: 101 }, { ...parent, api: {}, client: {} });
  expect(current.api).toBeNull();
  expect(createClient.mock.calls.map(([url]) => url)).toEqual(["relay"]);
});

it("keeps a historical connection across block changes and releases it on migration and unmount", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  const relay = clientFor("relay");
  const hub = clientFor("hub");
  await showCall({ blockTime: 90, blockHash: "old" });
  await showCall({ blockTime: 95, blockHash: "later" });
  expect(createClient).toHaveBeenCalledTimes(1);
  expect(current.api.blockHash).toBe("later");
  expect(current.client).toBe(relay);
  await showCall({ blockTime: 100, blockHash: "new" });
  expect(createClient.mock.calls.map(([url]) => url)).toEqual(["relay", "hub"]);
  expect(current.client).toBe(hub);
  expect(relay.destroy).toHaveBeenCalledTimes(1);
  expect(hub._request).not.toHaveBeenCalled();
  await act(async () => root.render(null));
  expect(hub.destroy).toHaveBeenCalledTimes(1);
});

it("drops a missing parent API without destroying a borrowed client", async () => {
  isAssetHubMigrated.mockReturnValue(false);
  const client = { destroy: vi.fn() };
  const indexer = { blockHash: "old" };
  await showCall(indexer, { client, api: {} });
  expect(current.api.blockHash).toBe("old");
  await showCall(indexer, { client: null, api: null });
  expect(current.api).toBeNull();
  await act(async () => root.render(null));
  expect(client.destroy).not.toHaveBeenCalled();
  expect(createClient).not.toHaveBeenCalled();
});

it("gives the owned PAPI session every eligible relay endpoint without mixing in the hub", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  const previous = settings.relayChainEndpoints;
  settings.relayChainEndpoints = [{ url: "relay1" }, { url: "relay2" }];
  try {
    clientFor("relay");
    await showCall({ blockTime: 20, blockHash: "0xold" }, { endpoint: "hub" });
    await showCall(
      { blockTime: 30, blockHash: "0xother" },
      { endpoint: "hub" },
    );
    expect(createClient).toHaveBeenCalledOnce();
    expect(createClient.mock.calls[0][0]).toEqual(["relay1", "relay2"]);
  } finally {
    settings.relayChainEndpoints = previous;
  }
});
