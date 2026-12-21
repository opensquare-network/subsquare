// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import useReceivedProxies from "./useReceivedProxies";
import useAllServerProxies from "./useAllServerProxies";
import useAllOnChainProxies from "./useAllOnChainProxies";

vi.mock("./useAllServerProxies", () => ({ default: vi.fn() }));
vi.mock("./useAllOnChainProxies", () => ({ default: vi.fn() }));
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));

const key = new Uint8Array(32).fill(7);
const bob = encodeAddress(key, 0);
const alice = {
  delegator: "Alice",
  delegatee: bob,
  proxyType: "Any",
  delay: 0,
};
const carol = { ...alice, delegator: "Carol", delay: 10 };
const idle = { proxies: [], loading: false, loaded: false, failed: false };
const pending = { ...idle, loading: true };
const failed = { ...idle, failed: true };
const server = { proxies: [alice], loading: false, failed: false };
const chain = { ...idle, loaded: true, proxies: [carol] };
let root, renders;

function Probe({ address }) {
  const result = useReceivedProxies(address);
  renders.push(result);
  return null;
}

function show(backend, rpc, address = bob) {
  useAllServerProxies.mockReturnValue(backend);
  useAllOnChainProxies.mockReturnValue(rpc);
  renders = [];
  act(() => root.render(<Probe address={address} />));
  return renders[0];
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it.each([
  ["no RPC connection", server, idle, [alice]],
  ["RPC still loading", server, pending, [alice]],
  ["RPC failed", server, failed, [alice]],
  ["server still loading", pending, chain, [carol]],
  ["server failed", failed, chain, [carol]],
  ["both succeeded", server, chain, [carol]],
  ["chain confirmed empty", server, { ...chain, proxies: [] }, []],
  ["server confirmed empty", { ...server, proxies: [] }, pending, []],
])(
  "uses the current rows on the first render with %s",
  (_, backend, rpc, proxies) => {
    expect(show(backend, rpc)).toMatchObject({
      proxies,
      loading: false,
      failed: false,
    });
  },
);

it.each([
  [pending, pending, true, false],
  [failed, pending, true, false],
  [pending, failed, true, false],
  [pending, idle, true, false],
  [failed, idle, false, true],
  [failed, failed, false, true],
])(
  "clears stale data while waiting or when neither source succeeded (%#)",
  (backend, rpc, loading, hasFailed) => {
    show(server, chain);
    expect(show(backend, rpc)).toMatchObject({
      proxies: [],
      loading,
      failed: hasFailed,
    });
    expect(show(server, chain)).toMatchObject({
      proxies: [carol],
      loading: false,
      failed: false,
    });
  },
);

it("keeps equivalent addresses and delayed duplicates, then refilters when the account changes", () => {
  const other = { ...alice, delegatee: "other" };
  const rows = { ...chain, proxies: [carol, other, carol] };
  show(server, rows, encodeAddress(key, 42));
  expect(renders.at(-1).proxies).toEqual([carol, carol]);
  expect(show(server, rows, "other").proxies).toEqual([other]);
  expect(show(server, rows, null).proxies).toEqual([]);
});
