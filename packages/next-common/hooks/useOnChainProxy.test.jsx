// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import { useContextApi } from "next-common/context/api";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useOnChainProxyInfo from "./useOnChainProxy";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));

let root, proxies, renders;
const any = { delegate: "Bob", proxyType: "Any" };
const governance = { delegate: "Bob", proxyType: "Governance" };

function Probe({ address }) {
  const proxy = useOnChainProxyInfo(address);
  renders.push(proxy);
  return proxy?.proxyType?.toString() ?? null;
}

async function show(address) {
  renders = [];
  await act(async () => root.render(<Probe address={address} />));
  return { first: renders[0], latest: renders.at(-1) };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  proxies = vi.fn().mockResolvedValue([[any]]);
  useContextApi.mockReturnValue({ query: { proxy: { proxies } } });
  useRealAddress.mockReturnValue("Bob");
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("matches the first delegate across SS58 prefixes and reuses the read when only the signer changes", async () => {
  const key = new Uint8Array(32).fill(5);
  const other = { delegate: encodeAddress(key, 0), proxyType: "Staking" };
  proxies.mockResolvedValue([[other, governance, any]]);
  expect((await show("Alice")).latest).toBe(governance);
  useRealAddress.mockReturnValue(encodeAddress(key, 42));
  expect((await show("Alice")).first).toBe(other);
  useRealAddress.mockReturnValue("unrelated");
  expect((await show("Alice")).latest).toBeFalsy();
  useRealAddress.mockReturnValue(null);
  expect((await show("Alice")).latest).toBeNull();
  expect(proxies).toHaveBeenCalledExactlyOnceWith("Alice");
});

it("hides the previous proxy type on the first render for another delegator", async () => {
  expect((await show("Alice")).latest).toBe(any);
  proxies.mockResolvedValue([[governance]]);
  expect(await show("Carol")).toEqual({ first: null, latest: governance });
});

it("does not replace Carol's Governance hint when Alice's Any response arrives late", async () => {
  const old = Promise.withResolvers();
  proxies.mockReturnValueOnce(old.promise).mockResolvedValue([[governance]]);
  await show("Alice");
  await show("Carol");
  await act(async () => old.resolve([[any]]));
  expect(renders.at(-1)).toBe(governance);
});

it("scopes a read to the API even when two connections share the same reader", async () => {
  await show("Alice");
  proxies.mockResolvedValue([[]]);
  useContextApi.mockReturnValue({ query: { proxy: { proxies } } });
  const { first, latest } = await show("Alice");
  expect(first).toBeNull();
  expect(latest).toBeFalsy();
  expect(proxies).toHaveBeenCalledTimes(2);
});

it("clears the hint on disconnect and skips missing addresses and unsupported chains", async () => {
  await show("Alice");
  expect((await show(null)).first).toBeNull();
  expect(proxies).toHaveBeenCalledOnce();
  await show("Alice");
  useContextApi.mockReturnValue(null);
  expect((await show("Alice")).first).toBeNull();
  useContextApi.mockReturnValue({ query: {} });
  expect((await show("Alice")).latest).toBeNull();
});

it("clears a failed lookup and recovers after reconnecting", async () => {
  await show("Alice");
  proxies.mockRejectedValueOnce(new Error("disconnected"));
  expect((await show("Carol")).latest).toBeNull();
  useContextApi.mockReturnValue(null);
  await show("Carol");
  useContextApi.mockReturnValue({ query: { proxy: { proxies } } });
  expect((await show("Carol")).latest).toBe(any);
});

it("ignores a late rejection after returning to the same delegator", async () => {
  const old = Promise.withResolvers();
  proxies.mockReturnValueOnce(old.promise).mockResolvedValue([[governance]]);
  await show("Alice");
  await show("Carol");
  await show("Alice");
  await act(async () => old.reject(new Error("old")));
  expect(renders.at(-1)).toBe(governance);
});

it("does not inspect a response after the signer unmounts", async () => {
  const old = Promise.withResolvers();
  const toString = vi.fn();
  proxies.mockReturnValueOnce(old.promise);
  await show("Alice");
  act(() => root.render(null));
  await act(async () => old.resolve([[{ delegate: { toString } }]]));
  expect(toString).not.toHaveBeenCalled();
});
