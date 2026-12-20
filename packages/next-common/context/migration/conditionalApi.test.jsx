// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getChainApi, getChainApiAt } from "next-common/utils/getChainApi";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { acquireChainApi } from "next-common/services/chain/sharedChainApi";
import { ApiContext, RpcChainContext } from "next-common/context/api/scope";
import useCollectiveValue from "next-common/utils/hooks/collectives/useCollectiveValue";
import {
  MigrationConditionalApiProvider,
  useConditionalContextApi,
  useConditionalContextApiError,
} from "./conditionalApi";

const contextApi = { name: "current" };
const settings = {
  endpoints: [{ url: "hub" }],
  relayChainEndpoints: [{ url: "relay" }],
  assethubMigration: { timestamp: 100 },
};
let scope;
vi.mock("next-common/context/api", () => ({ useContextApi: () => contextApi }));
vi.mock("next-common/context/collective", () => ({
  useCollectivePallet: () => "council",
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => settings,
}));
vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: "/council/motions/1" }),
}));
vi.mock("next-common/utils/chain", () => ({
  isKusamaChain: () => false,
  getRelayChain: () => "polkadot",
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: vi.fn(),
}));
vi.mock("next-common/utils/getChainApi", () => ({
  getChainApi: vi.fn(),
  getChainApiAt: vi.fn(),
}));
vi.mock("next-common/services/chain/apis/metadata", () => ({
  default: vi.fn(),
}));

function Probe() {
  const api = useConditionalContextApi();
  const error = useConditionalContextApiError();
  return [error?.message, api?.name].filter(Boolean).join(" ") || "loading";
}

let root, container;
async function render(indexer, requireHistorical = false) {
  await act(async () => {
    root.render(
      <RpcChainContext.Provider value={scope}>
        <ApiContext.Provider value={contextApi}>
          <MigrationConditionalApiProvider
            indexer={indexer}
            requireHistorical={requireHistorical}
          >
            <Probe />
          </MigrationConditionalApiProvider>
        </ApiContext.Provider>
      </RpcChainContext.Provider>,
    );
  });
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  scope = null;
  container = document.createElement("div");
  root = createRoot(container);
  getChainApi.mockResolvedValue({ name: "hub", disconnect: vi.fn() });
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("shares one failover attempt and releases the timed-out and active APIs", async () => {
  vi.useFakeTimers();
  const first = Promise.withResolvers();
  const stale = { disconnect: vi.fn() };
  const ready = { disconnect: vi.fn() };
  getChainApi.mockReturnValueOnce(first.promise).mockResolvedValueOnce(ready);
  const nodes = [{ url: "relay1" }, { url: "relay1" }, { url: "relay2" }];
  const a = acquireChainApi(nodes);
  const b = acquireChainApi(nodes);
  expect(a.promise).toBe(b.promise);
  await vi.advanceTimersByTimeAsync(20000);
  expect(getChainApi.mock.calls.map(([urls]) => urls)).toEqual([
    ["relay1", "relay2"],
    ["relay2", "relay1"],
  ]);
  expect(getChainApi.mock.calls[0][2].aborted).toBe(true);
  expect(await a.promise).toBe(ready);
  first.resolve(stale);
  a.release();
  a.release();
  await vi.advanceTimersByTimeAsync(0);
  expect(stale.disconnect).toHaveBeenCalledOnce();
  expect(ready.disconnect).not.toHaveBeenCalled();
  b.release();
  await vi.advanceTimersByTimeAsync(0);
  expect(ready.disconnect).toHaveBeenCalledOnce();
});

it("does not start a fallback after the last consumer leaves", async () => {
  getChainApi.mockReturnValueOnce(new Promise(() => {}));
  const shared = acquireChainApi([{ url: "one" }, { url: "two" }]);
  shared.release();
  await expect(shared.promise).rejects.toMatchObject({ name: "AbortError" });
  expect(getChainApi.mock.calls[0][2].aborted).toBe(true);
  expect(getChainApi).toHaveBeenCalledOnce();
});

it("reports a stalled historical lookup without exposing live state", async () => {
  vi.useFakeTimers();
  const late = Promise.withResolvers();
  getChainApiAt.mockReturnValueOnce(late.promise);
  await render({ blockHeight: 42 });
  await act(async () => vi.advanceTimersByTimeAsync(20000));
  expect(container.textContent).toMatch(/timed out/);
  await act(async () => late.resolve({ name: "late" }));
  expect(container.textContent).toMatch(/timed out/);
});

describe.each([false, true])("historical API (migrated: %s)", (migrated) => {
  beforeEach(() => {
    isAssetHubMigrated.mockReturnValue(migrated);
  });

  it.each(["success", "failure"])(
    "ignores a late %s for the previous block",
    async (outcome) => {
      const old = Promise.withResolvers();
      getChainApiAt
        .mockReturnValueOnce(old.promise)
        .mockResolvedValue({ name: "new" });
      await render({ blockHeight: 10, blockTime: 110 });
      await render({ blockHash: "0xnew", blockHeight: 20, blockTime: 120 });
      expect(container.textContent).toBe("new");
      await act(async () => {
        if (outcome === "success") old.resolve({ name: "old" });
        else old.reject(new Error("stale error"));
      });
      expect(container.textContent).toBe("new");
      expect(getChainApiAt).toHaveBeenCalledTimes(2);
      expect(getChainApiAt).toHaveBeenLastCalledWith(
        expect.anything(),
        "0xnew",
      );
    },
  );

  it("never substitutes current membership for missing historical data", async () => {
    await render(null, true);
    expect(container.textContent).toBe("Historical block is unavailable");
    await render(null);
    expect(container.textContent).toBe(migrated ? "hub" : "current");
  });

  it("clears previous data during a new lookup and surfaces the active error", async () => {
    const next = Promise.withResolvers();
    getChainApiAt
      .mockResolvedValueOnce({ name: "old" })
      .mockReturnValueOnce(next.promise);
    await render({ blockHeight: 10, blockTime: 110 });
    expect(container.textContent).toBe("old");
    await render({ blockHeight: 20, blockTime: 120 });
    expect(container.textContent).toBe("loading");
    await act(async () => next.reject(new Error("block unavailable")));
    expect(container.textContent).toBe("block unavailable");
  });
});

it("reuses the active Asset Hub session for current and post-migration reads", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  scope = "polkadot-assethub";
  getChainApiAt.mockResolvedValue({ name: "at" });
  await render(null);
  expect(container.textContent).toBe("current");
  expect(getChainApi).not.toHaveBeenCalled();

  await render({ blockHash: "0xhub", blockTime: 110 });
  expect(container.textContent).toBe("at");
  expect(getChainApiAt).toHaveBeenCalledWith(contextApi, "0xhub");
  expect(getChainApi).not.toHaveBeenCalled();
});

it("reads an old referendum on Relay and switches to the selected Hub exactly at migration", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  scope = "polkadot-assethub";
  const relay = { name: "relay", disconnect: vi.fn() };
  getChainApi.mockResolvedValue(relay);
  getChainApiAt.mockImplementation(async (api, hash) => ({
    name: `${api.name}@${hash}`,
  }));
  await render({ blockTime: "99", blockHash: "0xold" });
  expect(getChainApi.mock.calls[0][0]).toEqual(["relay"]);
  expect(container.textContent).toBe("relay@0xold");
  await render({ blockTime: "100", blockHash: "0xnew" });
  expect(container.textContent).toBe("current@0xnew");
  expect(relay.disconnect).toHaveBeenCalledOnce();
  expect(getChainApi).toHaveBeenCalledOnce();
});

it("surfaces a failed Relay lookup without retrying the block on the current Hub", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  scope = "polkadot-assethub";
  getChainApi.mockRejectedValue(new Error("Relay unavailable"));
  await render({ blockTime: 99, blockHeight: 42 });
  expect(container.textContent).toBe("Relay unavailable");
  expect(getChainApiAt).not.toHaveBeenCalled();
  expect(getChainApi.mock.calls.map(([urls]) => urls)).toEqual([["relay"]]);
});

it("shares one migrated connection and disconnects after the last consumer unmounts", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  const pending = Promise.withResolvers();
  const api = { name: "hub", disconnect: vi.fn() };
  getChainApi.mockReturnValueOnce(pending.promise);

  function Pair({ first = true, second = true }) {
    return (
      <>
        {first && (
          <MigrationConditionalApiProvider key="first">
            <Probe />
          </MigrationConditionalApiProvider>
        )}
        {second && (
          <MigrationConditionalApiProvider key="second">
            <Probe />
          </MigrationConditionalApiProvider>
        )}
      </>
    );
  }

  await act(async () => root.render(<Pair />));
  expect(getChainApi).toHaveBeenCalledOnce();
  await act(async () => pending.resolve(api));
  expect(container.textContent).toBe("hubhub");

  await act(async () => root.render(<Pair second={false} />));
  expect(api.disconnect).not.toHaveBeenCalled();
  expect(container.textContent).toBe("hub");

  await act(async () => root.render(null));
  expect(api.disconnect).toHaveBeenCalledOnce();
});

it("ignores a late relay connection after switching to Asset Hub", async () => {
  isAssetHubMigrated.mockReturnValue(true);
  const relay = Promise.withResolvers();
  getChainApi.mockReturnValueOnce(relay.promise);
  getChainApiAt.mockImplementation(async (api) => api);
  await render({ blockHeight: 10, blockTime: 90 });
  await render({ blockHeight: 20, blockTime: 110 });
  const disconnect = vi.fn();
  await act(async () => relay.resolve({ name: "relay", disconnect }));
  expect(container.textContent).toBe("hub");
  expect(disconnect).toHaveBeenCalledOnce();
  expect(getChainApiAt).toHaveBeenCalledTimes(1);
});

it("resolves height zero as a historical block instead of using the live API", async () => {
  const original = await vi.importActual("next-common/utils/getChainApi");
  const api = {
    rpc: { chain: { getBlockHash: vi.fn().mockResolvedValue("0xgenesis") } },
    at: vi.fn().mockResolvedValue({ name: "genesis" }),
  };
  isAssetHubMigrated.mockReturnValue(true);
  getChainApi.mockResolvedValue({ ...api, disconnect: vi.fn() });
  getChainApiAt.mockImplementation(original.getChainApiAt);
  await render({ blockHeight: 0, blockTime: 0 }, true);
  expect(container.textContent).toBe("genesis");
  expect(api.at).toHaveBeenCalledWith("0xgenesis");
});

it.each(["members", "prime"])(
  "discards a stale %s query after the block changes",
  async (storage) => {
    const old = Promise.withResolvers();
    const current = Promise.withResolvers();
    function Value({ request }) {
      const { value } = useCollectiveValue(request, storage);
      return value || "loading";
    }
    function apiFor(request) {
      return { query: { council: { [storage]: () => request.promise } } };
    }

    await act(async () => root.render(<Value request={apiFor(old)} />));
    await act(async () => root.render(<Value request={apiFor(current)} />));
    await act(async () => current.resolve({ toJSON: () => "new" }));
    await act(async () => old.resolve({ toJSON: () => "old" }));
    expect(container.textContent).toBe("new");
    await act(async () => root.render(<Value request={null} />));
    expect(container.textContent).toBe("loading");
  },
);
