// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import node, {
  getInitNodeUrl,
  setAutoSwitch,
  setCurrentNode,
} from "next-common/store/reducers/nodeSlice";
import { getInitialNodeSelection } from "next-common/store/nodePreferences";
import { getOriginApi } from "next-common/services/chain/api";
import { useChainSettings } from "next-common/context/chain";
import { getPapi, getPapiPallets } from "next-common/services/chain/papi";
import ApiProvider, { useContextApi } from "./index";
import { PapiProvider, useContextPapi } from "../papi";

vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: vi.fn(() => ({ enablePapi: true })),
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ endpoints: [{ url: "default" }] }),
}));
vi.mock("next-common/services/chain/api", () => ({ getOriginApi: vi.fn() }));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(),
  getPapiPallets: vi.fn(),
}));

let store, root, legacy, papi;
function Probe() {
  legacy = useContextApi();
  papi = useContextPapi();
  return null;
}

async function mount(urls = ["a", "b", "c"]) {
  store = configureStore({
    reducer: { node },
    preloadedState: {
      node: {
        chain: "polkadot",
        currentNode: urls[0],
        nodes: urls.map((url) => ({ url })),
      },
    },
  });
  await act(async () =>
    root.render(
      <Provider store={store}>
        <ApiProvider>
          <PapiProvider>
            <Probe />
          </PapiProvider>
        </ApiProvider>
      </Provider>,
    ),
  );
}

async function advance(ms) {
  await act(async () => vi.advanceTimersByTimeAsync(ms));
}

function nextConnection(ping) {
  getOriginApi.mockImplementationOnce(async (_, url) => ({
    url,
    rpc: { system: { chain: ping } },
  }));
}

it("publishes the first latency without waiting for a health check or blocking the API", async () => {
  const response = Promise.withResolvers();
  const ping = vi
    .fn()
    .mockReturnValueOnce(response.promise)
    .mockResolvedValue("chain");
  nextConnection(ping);
  await mount();
  expect(legacy.url).toBe("a");
  expect(papi.api.url).toBe("a");
  expect(ping).toHaveBeenCalledOnce();
  expect(store.getState().node.nodes[0].delay).toBeUndefined();
  await advance(84);
  await act(async () => response.resolve("chain"));
  expect(store.getState().node.nodes[0].delay).toBe(84);
  expect(papi.client._request).not.toHaveBeenCalled();
  await advance(30000);
  expect(ping).toHaveBeenCalledTimes(2);
  expect(papi.client._request).toHaveBeenCalledOnce();
  expect(store.getState().node.nodes[0].delay).toBe(0);
});

it.each(["reject", "throw", "timeout"])(
  "a first latency probe can %s without switching nodes",
  async (failure) => {
    const response = Promise.withResolvers();
    const ping = vi
      .fn()
      .mockImplementationOnce(() => {
        if (failure === "throw") throw new Error("unavailable");
        if (failure === "reject")
          return Promise.reject(new Error("unavailable"));
        return response.promise;
      })
      .mockResolvedValue("chain");
    nextConnection(ping);
    await mount();
    expect(ping).toHaveBeenCalledOnce();
    await advance(10001);
    await act(async () => response.resolve("late"));
    expect(store.getState().node.nodes[0].delay).toBeUndefined();
    expect(legacy.url).toBe("a");
    await advance(30000);
    expect(store.getState().node.nodes[0].delay).toBe(0);
    expect(getOriginApi).toHaveBeenCalledOnce();
  },
);

it("defers an initial sample in a background tab until visible", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  await mount();
  const ping = legacy.rpc.system.chain;
  expect(ping).not.toHaveBeenCalled();
  await advance(1000);
  hidden.mockReturnValue(false);
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(ping).toHaveBeenCalledOnce();
  expect(store.getState().node.nodes[0].delay).toBe(0);
});

it("ignores an initial sample after returning to the same endpoint", async () => {
  const old = Promise.withResolvers();
  nextConnection(() => old.promise);
  await mount();
  await act(async () => store.dispatch(setCurrentNode({ url: "b" })));
  await act(async () => store.dispatch(setCurrentNode({ url: "a" })));
  await advance(73);
  await act(async () => old.resolve("old"));
  expect(store.getState().node.nodes[0].delay).toBe(0);
});

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const storage = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  });
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  root = createRoot(document.createElement("div"));
  getOriginApi.mockImplementation(async (_, url) => ({
    url,
    rpc: { system: { chain: vi.fn().mockResolvedValue("chain") } },
  }));
  getPapi.mockImplementation((url) => ({
    api: { url },
    client: {
      url,
      destroy: vi.fn(),
      _request: vi.fn().mockResolvedValue("chain"),
    },
  }));
  getPapiPallets.mockResolvedValue([]);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("ignores removed preferences and keeps a valid manual preference", () => {
  localStorage.setItem("nodeUrl-polkadot", "removed");
  expect(getInitNodeUrl("polkadot", ["hub"])).toBe("hub");
  localStorage.setItem("nodeUrl-polkadot", "hub");
  expect(getInitNodeUrl("polkadot", ["other", "hub"])).toBe("hub");
});

it("checks an overdue sample once on resume and leaves a fresh one alone", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  await mount();
  const ping = legacy.rpc.system.chain;
  const visible = async () => {
    hidden.mockReturnValue(false);
    await act(async () =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
  };
  hidden.mockReturnValue(true);
  await advance(5000);
  await visible();
  expect(ping).toHaveBeenCalledOnce();
  hidden.mockReturnValue(true);
  await advance(30000);
  expect(ping).toHaveBeenCalledOnce();
  const response = Promise.withResolvers();
  ping.mockReturnValueOnce(response.promise);
  await visible();
  await visible();
  expect(ping).toHaveBeenCalledTimes(2);
  await advance(127);
  await act(async () => response.resolve("chain"));
  expect(store.getState().node.nodes[0].delay).toBe(127);
  await advance(29999);
  expect(ping).toHaveBeenCalledTimes(2);
  await advance(1);
  expect(ping).toHaveBeenCalledTimes(3);
  act(() => root.render(null));
  await advance(60000);
  await visible();
  expect(ping).toHaveBeenCalledTimes(3);
});

it("clears the old reading on switch, exhaustion and retry", async () => {
  await mount();
  const nodes = () => store.getState().node.nodes;
  expect(nodes()[0].delay).toBe(0);
  const pending = Promise.withResolvers();
  nextConnection(() => pending.promise);
  await act(async () => store.dispatch(setCurrentNode({ url: "b" })));
  expect(nodes()[0].delay).toBeUndefined();
  expect(nodes()[1].delay).toBeUndefined();
  await advance(33);
  await act(async () => pending.resolve("chain"));
  expect(nodes()[1].delay).toBe(33);
  await act(async () => store.dispatch(setAutoSwitch(false)));
  papi.client._request.mockRejectedValueOnce(new Error("offline"));
  await advance(30000);
  expect(store.getState().node.exhausted).toBe(true);
  expect(nodes()[1].delay).toBeUndefined();
  nextConnection(() => new Promise(() => {}));
  await act(async () => papi.retryConnection());
  expect(nodes()[1].delay).toBeUndefined();
});

it("clears the signal offline and refreshes it once on reconnect", async () => {
  const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
  await mount();
  const ping = legacy.rpc.system.chain;
  online.mockReturnValue(false);
  act(() => window.dispatchEvent(new Event("offline")));
  expect(store.getState().node.nodes[0].delay).toBeUndefined();
  await advance(2000);
  online.mockReturnValue(true);
  await act(async () => window.dispatchEvent(new Event("online")));
  expect(ping).toHaveBeenCalledTimes(2);
  expect(store.getState().node.nodes[0].delay).toBe(0);
  expect(getOriginApi).toHaveBeenCalledOnce();
});

it("ignores a pre-offline health check without postponing the next check", async () => {
  await mount();
  const ping = legacy.rpc.system.chain;
  const old = Promise.withResolvers();
  ping.mockReturnValueOnce(old.promise);
  await advance(30000);
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(ping).toHaveBeenCalledTimes(2);
  act(() => window.dispatchEvent(new Event("offline")));
  await act(async () => window.dispatchEvent(new Event("online")));
  expect(ping).toHaveBeenCalledTimes(3);
  await advance(900);
  await act(async () => old.resolve("old"));
  expect(store.getState().node.nodes[0].delay).toBe(0);
  await advance(29100);
  expect(ping).toHaveBeenCalledTimes(4);
});

it("drops an expired signal when refreshing fails without triggering failover", async () => {
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  await mount();
  hidden.mockReturnValue(true);
  await advance(31000);
  const ping = legacy.rpc.system.chain;
  ping.mockRejectedValueOnce(new Error("unavailable"));
  hidden.mockReturnValue(false);
  await act(async () => document.dispatchEvent(new Event("visibilitychange")));
  expect(store.getState().node.nodes[0].delay).toBeUndefined();
  expect(legacy.url).toBe("a");
  await advance(29000);
  expect(ping).toHaveBeenCalledTimes(3);
});

it("defaults to automatic failover even for an existing node preference", () => {
  localStorage.setItem("nodeUrl-polkadot", "b");
  expect(getInitialNodeSelection("polkadot", ["a", "b"])).toEqual({
    currentNode: "b",
    autoSwitch: true,
  });
});

it("tries a selected node first and switches only after it fails", async () => {
  useChainSettings.mockReturnValue({
    enablePapi: true,
    assethubMigration: { timestamp: 100 },
  });
  await mount();
  expect(papi.rpcChain).toBe("polkadot-assethub");
  await act(async () => store.dispatch(setCurrentNode({ url: "c" })));
  expect(legacy.url).toBe("c");
  expect(papi.endpoint).toBe("c");
  papi.client._request.mockRejectedValueOnce(new Error("closed"));
  await advance(30000);
  expect(legacy.url).toBe("a");
  expect(papi.endpoint).toBe("a");
  expect(localStorage.getItem("nodeUrl-polkadot")).toBe("c");

  await act(async () => store.dispatch(setAutoSwitch(false)));
  expect(getInitialNodeSelection("polkadot", ["a", "c"])).toEqual({
    currentNode: "a",
    autoSwitch: false,
  });
  expect(getInitialNodeSelection("polkadot-people", ["a"]).autoSwitch).toBe(
    true,
  );
  expect(getInitialNodeSelection("polkadot", ["b"])).toEqual({
    currentNode: "b",
    autoSwitch: true,
  });
  legacy.rpc.system.chain.mockRejectedValueOnce(new Error("closed"));
  await advance(30000);
  expect(store.getState().node.exhausted).toBe(true);
  await advance(30000);
  expect(legacy.url).toBe("a");
  expect(papi.endpoint).toBe("a");
});

it("stays on the selected URL until Auto Switch is enabled after failure", async () => {
  await mount();
  await act(async () => store.dispatch(setAutoSwitch(false)));
  getPapiPallets.mockRejectedValue(new Error("offline"));
  await act(async () => store.dispatch(setCurrentNode({ url: "b" })));
  expect(store.getState().node).toMatchObject({
    currentNode: "b",
    autoSwitch: false,
    exhausted: true,
  });
  await act(async () => papi.retryConnection());
  expect(getPapi.mock.calls.map(([url]) => url)).toEqual(["a", "b", "b"]);
  getPapiPallets.mockResolvedValue([]);
  await act(async () => store.dispatch(setAutoSwitch(true)));
  expect(legacy.url).toBe("a");
  expect(papi.api.url).toBe("a");
  expect(getInitialNodeSelection("polkadot", ["a", "b"])).toEqual({
    currentNode: "b",
    autoSwitch: true,
  });
  await advance(30000);
  expect(getPapi).toHaveBeenCalledTimes(4);
});

it("keeps healthy sessions when changing the switch in either direction", async () => {
  await mount();
  await act(async () => store.dispatch(setAutoSwitch(false)));
  await act(async () => store.dispatch(setAutoSwitch(true)));
  expect(getOriginApi).toHaveBeenCalledOnce();
  expect(getPapi).toHaveBeenCalledOnce();
});

it("can save the current fallback as a preference without reconnecting", async () => {
  localStorage.setItem("nodeUrl-polkadot", "a");
  getOriginApi.mockRejectedValueOnce(new Error("offline"));
  await mount();
  expect(legacy.url).toBe("b");
  await act(async () => store.dispatch(setCurrentNode({ url: "b" })));
  expect(getInitialNodeSelection("polkadot", ["a", "b"])).toEqual({
    currentNode: "b",
    autoSwitch: true,
  });
  expect(getOriginApi).toHaveBeenCalledTimes(2);
  expect(getPapi).toHaveBeenCalledTimes(2);
});

it("switches both sessions once when both clients fail and preserves preferences", async () => {
  localStorage.setItem("nodeUrl-polkadot", "a");
  getOriginApi.mockRejectedValueOnce(new Error("offline"));
  getPapiPallets.mockRejectedValueOnce(new Error("offline"));
  await mount();
  expect(legacy.url).toBe("b");
  expect(papi.api.url).toBe("b");
  expect(getPapi).toHaveBeenCalledTimes(2);
  expect(getOriginApi.mock.calls[0][2].aborted).toBe(true);
  expect(getPapi.mock.results[0].value.client.destroy).toHaveBeenCalledOnce();
  expect(localStorage.getItem("nodeUrl-polkadot")).toBe("a");
});

it("keeps a working legacy chain when optional PAPI setup fails", async () => {
  useChainSettings.mockReturnValue({ enablePapi: false });
  getPapiPallets.mockRejectedValue(new Error("unsupported"));
  await mount();
  await advance(60000);
  expect(legacy.url).toBe("a");
  expect(getOriginApi).toHaveBeenCalledOnce();
});

it("reconsiders failed nodes after a stable connection", async () => {
  getOriginApi.mockRejectedValueOnce(new Error("offline"));
  await mount(["a", "b"]);
  expect(papi.endpoint).toBe("b");
  await advance(60000);
  papi.client._request.mockRejectedValueOnce(new Error("closed"));
  await advance(30000);
  expect(papi.endpoint).toBe("a");
  expect(legacy.url).toBe("a");
});

it.each(["papi", "legacy"])(
  "times out %s initialization and ignores its late result",
  async (kind) => {
    const slow = Promise.withResolvers();
    (kind === "papi" ? getPapiPallets : getOriginApi).mockReturnValueOnce(
      slow.promise,
    );
    await mount();
    await advance(19999);
    expect(getPapi).toHaveBeenCalledOnce();
    await advance(1);
    expect(legacy.url).toBe("b");
    expect(papi.endpoint).toBe("b");
    await act(async () =>
      slow.resolve(kind === "papi" ? [{ name: "stale" }] : { url: "old" }),
    );
    expect(papi.checkPallet("stale")).toBe(false);
    expect(legacy.url).toBe("b");
    expect(getPapi.mock.results[0].value.client.destroy).toHaveBeenCalledOnce();
  },
);

it("skips duplicate nodes, backs off after one pass and cancels retry after a manual switch", async () => {
  getPapiPallets.mockRejectedValue(new Error("offline"));
  await mount(["a", "a", "b"]);
  expect(getPapi.mock.calls.map(([url]) => url)).toEqual(["a", "b"]);
  expect(store.getState().node.exhausted).toBe(true);
  await advance(29999);
  expect(getPapi).toHaveBeenCalledTimes(2);
  await advance(1);
  expect(getPapi).toHaveBeenCalledTimes(4);
  getPapiPallets.mockResolvedValue([]);
  await act(async () => store.dispatch(setCurrentNode({ url: "a" })));
  await advance(30000);
  expect(papi.api.url).toBe("a");
  expect(getPapi).toHaveBeenCalledTimes(5);
});

it.each(["manual", "online"])(
  "retries a single node on %s recovery",
  async (source) => {
    getPapiPallets.mockRejectedValueOnce(new Error("offline"));
    await mount(["a"]);
    expect(papi.connectionError.message).toBe("offline");
    await act(async () => {
      if (source === "manual") papi.retryConnection();
      else window.dispatchEvent(new Event("online"));
    });
    expect(papi.api.url).toBe("a");
    await advance(30000);
    expect(getOriginApi).toHaveBeenCalledTimes(2);
  },
);

it.each(["papi", "legacy"])(
  "switches after a stalled %s health check and stops checking after unmount",
  async (kind) => {
    await mount();
    const ping =
      kind === "papi" ? papi.client._request : legacy.rpc.system.chain;
    ping.mockClear();
    ping.mockReturnValueOnce(new Promise(() => {}));
    await advance(30000);
    expect(ping).toHaveBeenCalledOnce();
    await advance(10000);
    expect(legacy.url).toBe("b");
    expect(papi.api.url).toBe("b");
    const active = papi.client;
    await act(async () => root.render(null));
    await advance(60000);
    expect(active.destroy).toHaveBeenCalledOnce();
    expect(active._request).not.toHaveBeenCalled();
  },
);
