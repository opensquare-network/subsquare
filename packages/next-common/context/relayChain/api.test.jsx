// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getChainApi, getChainApiAt } from "next-common/utils/getChainApi";
import { useGlobalRelayChainApi } from "next-common/hooks/useGlobalRelayChainApi";
import { RelayChainApiProvider, useRelayChainApi } from "./index";
import { RelayChainBlockApiProvider, useRelayChainBlockApi } from "./blockApi";

let chain, root, container;
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/utils/chain", () => ({ getRelayChain: (name) => name }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (name) => ({
    assethubMigration: true,
    relayChainEndpoints: [{ url: name }],
    endpoints: [{ url: "hub" }],
  }),
}));
vi.mock("next-common/utils/getChainApi", () => ({
  getChainApi: vi.fn(),
  getChainApiAt: vi.fn(),
}));

function Relay() {
  return useRelayChainApi()?.name ?? "waiting";
}
function Staking() {
  return useGlobalRelayChainApi()?.name ?? "waiting";
}
function Block() {
  return useRelayChainBlockApi()?.name ?? "waiting";
}
function View({ block, staking = false }) {
  return (
    <>
      <RelayChainApiProvider>
        <Relay />
      </RelayChainApiProvider>
      {staking && <Staking />}
      {block !== undefined && (
        <RelayChainBlockApiProvider blockHeightOrHash={block}>
          <Block />
        </RelayChainBlockApiProvider>
      )}
    </>
  );
}
async function show(view) {
  await act(async () => root.render(view));
  return container.textContent;
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  chain = "polkadot";
  container = document.createElement("div");
  root = createRoot(container);
  getChainApi.mockImplementation(async ([name]) => ({
    name,
    disconnect: vi.fn(),
  }));
  getChainApiAt.mockImplementation(async (api, block) => ({
    name: `${api.name}@${block}`,
  }));
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("shares one relay across staking, providers and block views until the final release", async () => {
  const api = { name: "relay", disconnect: vi.fn() };
  getChainApi.mockResolvedValue(api);
  expect(await show(<View staking block={0} />)).toBe("relayrelayrelay@0");
  expect(getChainApi).toHaveBeenCalledOnce();
  expect(getChainApi.mock.calls[0][0]).toEqual(["polkadot"]);
  await show(<View />);
  expect(api.disconnect).not.toHaveBeenCalled();
  await show(null);
  expect(api.disconnect).toHaveBeenCalledOnce();
});

it("drops the old block while loading the next and ignores a late completion", async () => {
  const slow = Promise.withResolvers();
  expect(await show(<View block={1} />)).toBe("polkadotpolkadot@1");
  getChainApiAt.mockReturnValueOnce(slow.promise);
  expect(await show(<View block={2} />)).toBe("polkadotwaiting");
  expect(await show(<View block="0x03" />)).toBe("polkadotpolkadot@0x03");
  await act(async () => slow.resolve({ name: "stale" }));
  expect(container.textContent).toBe("polkadotpolkadot@0x03");
  expect(getChainApi).toHaveBeenCalledOnce();
});

it("closes a late relay after changing the staking chain", async () => {
  const pending = Promise.withResolvers();
  const disconnect = vi.fn();
  getChainApi.mockReturnValueOnce(pending.promise);
  await show(<Staking />);
  chain = "kusama";
  expect(await show(<Staking />)).toBe("kusama");
  await act(async () => pending.resolve({ name: "stale", disconnect }));
  expect(disconnect).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("kusama");
});

it("ignores a late connection from the first Strict Mode mount", async () => {
  const first = Promise.withResolvers();
  const old = { name: "old", disconnect: vi.fn() };
  const current = { name: "current", disconnect: vi.fn() };
  getChainApi.mockReturnValueOnce(first.promise).mockResolvedValueOnce(current);
  await show(
    <React.StrictMode>
      <View staking />
    </React.StrictMode>,
  );
  expect(getChainApi).toHaveBeenCalledTimes(2);
  expect(getChainApi.mock.calls[0][2].aborted).toBe(true);
  await act(async () => first.resolve(old));
  expect(container.textContent).toBe("currentcurrent");
  expect(old.disconnect).toHaveBeenCalledOnce();
  expect(current.disconnect).not.toHaveBeenCalled();
  await show(null);
  expect(current.disconnect).toHaveBeenCalledOnce();
});

it("keeps live access for an omitted block and never substitutes it for a failed lookup", async () => {
  expect(await show(<View block={null} />)).toBe("polkadotpolkadot");
  expect(getChainApiAt).not.toHaveBeenCalled();
  getChainApiAt.mockRejectedValueOnce(new Error("pruned"));
  expect(await show(<View block="0x01" />)).toBe("polkadotwaiting");
  expect(await show(<View block={2} />)).toBe("polkadotpolkadot@2");
});

it("coalesces retries after exhausting the relay list and stops retrying on unmount", async () => {
  vi.useFakeTimers();
  getChainApi.mockRejectedValueOnce(new Error("offline"));
  expect(await show(<View staking />)).toBe("waitingwaiting");
  await act(async () => vi.advanceTimersByTimeAsync(29999));
  expect(getChainApi).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(getChainApi).toHaveBeenCalledTimes(2);
  expect(container.textContent).toBe("polkadotpolkadot");
  chain = "kusama";
  getChainApi.mockRejectedValueOnce(new Error("offline"));
  await show(<View staking />);
  await show(null);
  await vi.advanceTimersByTimeAsync(30000);
  expect(getChainApi).toHaveBeenCalledTimes(3);
  expect(vi.getTimerCount()).toBe(0);
});
