// @vitest-environment jsdom
import React, { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePathname } from "next/navigation";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useChain, useChainSettings } from "next-common/context/chain";
import { useContextApi } from "next-common/context/api";
import { useContextPapi } from "next-common/context/papi";
import { AppShell } from "next-common/components/pages/appShell";
import { useProxyDepositsData } from "next-common/components/deposits/sections/proxy";
import { useMyDeposits, useMyDepositsCount } from "./accountDepositsContext";

vi.mock("next/head", () => ({ default: () => null }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("next-common/components/systemVersionUpgrade", () => ({
  default: null,
}));
vi.mock("next-common/components/charts/canvasContextFallback", () => ({}));
vi.mock("next-common/components/errorBoundary", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/context/global", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/store", () => ({ store: {} }));
vi.mock("react-redux", () => ({
  Provider: ({ children }) => children,
  useSelector: () => 0,
}));
vi.mock("next-common/store/reducers/preImagesSlice", () => ({
  preImagesTriggerSelector: () => 0,
}));
vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/context/chain", () => ({
  useChain: vi.fn(),
  useChainSettings: vi.fn(),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/papi", () => ({ useContextPapi: vi.fn() }));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));

const ADDRESS = "15oF4uVJwmo4TdGW7VfQxNLavjCXviqxT9S1MgbjMNHr6Sp5";
const OTHER = "14Gjs1TD93gnwEBfDMHoCgsuf1s2TVKUP6Z1qKmAZnZ8cW5q";
const DEPOSITS = "/account/deposits";
const VOTES = "/account/votes";
const modules = { proxy: true };
let root, rpc, deposits, proxy, count;
const mounts = vi.fn();
const rendered = vi.fn();

function Page({ children }) {
  useEffect(() => {
    mounts();
  }, []);
  return children;
}

function Badge() {
  count = useMyDepositsCount();
  rendered(count);
  return null;
}

function Details() {
  deposits = useMyDeposits();
  return <ProxySection />;
}

function ProxySection() {
  proxy = useProxyDepositsData();
  return null;
}

function show(pathname, children = null) {
  usePathname.mockReturnValue(pathname);
  return act(async () =>
    root.render(
      <StrictMode>
        <AppShell Component={Page} pageProps={{ children }} />
      </StrictMode>,
    ),
  );
}

function proxyResult(delegatee) {
  return { toJSON: () => [[{ delegatee }], 100] };
}

function makeRpc() {
  const entries = vi.fn().mockResolvedValue([]);
  const proxies = vi.fn().mockResolvedValue(proxyResult("first"));
  const stopIdentity = vi.fn();
  const stopSubs = vi.fn();
  const identityOf = vi.fn(async (_, callback) => {
    callback({ unwrap: () => ({ deposit: 20 }) });
    return stopIdentity;
  });
  const subsOf = vi.fn(async (_, callback) => {
    callback([0, []]);
    return stopSubs;
  });
  const api = {
    query: {
      preimage: { statusFor: { entries } },
      proxy: { proxies },
      identity: { identityOf, subsOf },
    },
  };
  return { api, entries, proxies, identityOf, subsOf, stopIdentity, stopSubs };
}

function expectCalls(source, times) {
  for (const method of [
    source.entries,
    source.proxies,
    source.identityOf,
    source.subsOf,
  ]) {
    expect(method).toHaveBeenCalledTimes(times);
  }
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  rpc = makeRpc();
  useRealAddress.mockReturnValue(ADDRESS);
  useChain.mockReturnValue("polkadot");
  useChainSettings.mockReturnValue({ modules });
  useContextApi.mockReturnValue(rpc.api);
  useContextPapi.mockReturnValue({ api: null });
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("keeps the global shell idle without consumers, even on the deposits path", async () => {
  await show(DEPOSITS);
  expectCalls(rpc, 0);
  await show(VOTES, <Badge />);
  expect(count).toBeNull();
  expectCalls(rpc, 0);
  await show(DEPOSITS, <Badge />);
  expectCalls(rpc, 1);
  expect(count).toBe(2);
});

it("waits for the first API without remounting the page and shares the badge load with the proxy section", async () => {
  useContextApi.mockReturnValue(null);
  const page = (
    <>
      <Badge />
      <ProxySection />
    </>
  );
  await show(DEPOSITS, page);
  const initialMounts = mounts.mock.calls.length;
  expect(count).toBeNull();
  expect(proxy.loading).toBe(true);
  useContextApi.mockReturnValue(rpc.api);
  await show(DEPOSITS, page);
  expect(mounts).toHaveBeenCalledTimes(initialMounts);
  expectCalls(rpc, 1);
  expect(proxy.items).toEqual([{ delegatee: "first" }]);
  expect(count).toBe(2);
});

it("shares one load across consumers and releases both subscriptions on last removal", async () => {
  await show(DEPOSITS, <Details />);
  await show(
    DEPOSITS,
    <>
      <Details />
      <Badge />
    </>,
  );
  expectCalls(rpc, 1);
  expect(deposits.address).toBe(ADDRESS);
  expect(rpc.proxies).toHaveBeenCalledWith(ADDRESS);
  expect(proxy).toMatchObject({ total: 1, balance: 100, loading: false });
  await show(DEPOSITS, <Badge />);
  expect(rpc.stopIdentity).not.toHaveBeenCalled();
  await show(DEPOSITS);
  expect(rpc.stopIdentity).toHaveBeenCalledTimes(1);
  expect(rpc.stopSubs).toHaveBeenCalledTimes(1);
});

it("keeps the successful badge and storage cache across account tabs without live RPC", async () => {
  await show(DEPOSITS, <Badge />);
  await show(VOTES, <Badge />);
  expect(count).toBe(2);
  expect(rpc.stopIdentity).toHaveBeenCalledTimes(1);
  await act(async () => rpc.identityOf.mock.calls[0][1]({ isNone: true }));
  expect(count).toBe(2);
  await show(DEPOSITS, <Badge />);
  expect(count).toBe(2);
  expect(rpc.entries).toHaveBeenCalledTimes(1);
  expect(rpc.proxies).toHaveBeenCalledTimes(1);
  expect(rpc.identityOf).toHaveBeenCalledTimes(2);
});

it.each(["chain", "api", "address", "disconnect"])(
  "drops the cached count immediately on inactive %s changes without remounting the page",
  async (change) => {
    await show(DEPOSITS, <Badge />);
    await show(VOTES, <Badge />);
    const previousMounts = mounts.mock.calls.length;
    rendered.mockClear();
    const next = change === "api" ? makeRpc() : rpc;
    if (change === "chain") useChain.mockReturnValue("kusama");
    if (change === "api") useContextApi.mockReturnValue(next.api);
    if (change === "address") useRealAddress.mockReturnValue(OTHER);
    if (change === "disconnect") useRealAddress.mockReturnValue(null);
    await show(VOTES, <Badge />);
    expect(rendered).not.toHaveBeenCalledWith(2);
    expect(count).toBeNull();
    expectCalls(rpc, 1);
    if (next !== rpc) expectCalls(next, 0);
    expect(mounts).toHaveBeenCalledTimes(previousMounts);
    await show(DEPOSITS, <Badge />);
    if (change === "disconnect") {
      expectCalls(rpc, 1);
      expect(count).toBeNull();
    } else {
      expectCalls(next, next === rpc ? 2 : 1);
      expect(next.proxies).toHaveBeenLastCalledWith(
        change === "address" ? OTHER : ADDRESS,
      );
      expect(count).toBe(2);
    }
  },
);

it.each(["chain", "api", "address"])(
  "ignores late RPC results and subscription callbacks after an active %s switch",
  async (change) => {
    const pending = Promise.withResolvers();
    rpc.proxies.mockReturnValueOnce(pending.promise);
    await show(DEPOSITS, <Details />);
    expect(deposits.count).toBeNull();
    const next = change === "api" ? makeRpc() : rpc;
    if (change === "chain") useChain.mockReturnValue("kusama");
    if (change === "api") useContextApi.mockReturnValue(next.api);
    if (change === "address") useRealAddress.mockReturnValue(OTHER);
    next.proxies.mockResolvedValue(proxyResult("new"));
    await show(DEPOSITS, <Details />);
    expect(rpc.stopIdentity).toHaveBeenCalledTimes(1);
    await act(async () => {
      rpc.identityOf.mock.calls[0][1]({ isNone: true });
      pending.resolve(proxyResult("stale"));
    });
    expect(proxy.items).toEqual([{ delegatee: "new" }]);
    expect(deposits.count).toBe(2);
  },
);

it("discards interrupted reads and releases late unsubscribe handles", async () => {
  const pending = Promise.withResolvers();
  const subscription = Promise.withResolvers();
  rpc.proxies.mockReturnValueOnce(pending.promise);
  rpc.identityOf.mockReturnValueOnce(subscription.promise);
  await show(DEPOSITS, <Details />);
  await show(DEPOSITS);
  await act(async () => {
    subscription.resolve(rpc.stopIdentity);
    pending.resolve(proxyResult("stale"));
  });
  expect(rpc.stopIdentity).toHaveBeenCalledTimes(1);
  await show(DEPOSITS, <Details />);
  expect(proxy.items).toEqual([{ delegatee: "first" }]);
  expect(rpc.proxies).toHaveBeenCalledTimes(2);
  expect(rpc.entries).toHaveBeenCalledTimes(1);
});

it("retries a failed section alone and never displays a partial total", async () => {
  rpc.proxies.mockRejectedValueOnce(new Error("RPC down"));
  await show(DEPOSITS, <Details />);
  expect(proxy.error).toBe(true);
  expect(deposits.count).toBeNull();
  await act(async () => proxy.onRetry());
  expect(proxy.error).toBe(false);
  expect(deposits.count).toBe(2);
  expect(rpc.proxies).toHaveBeenCalledTimes(2);
  expect(rpc.entries).toHaveBeenCalledTimes(1);
  expect(rpc.identityOf).toHaveBeenCalledTimes(1);
});

it("retries a failed identity subscription without repeating successful reads", async () => {
  rpc.identityOf.mockRejectedValueOnce(new Error("subscription failed"));
  await show(DEPOSITS, <Details />);
  expect(deposits.identity.status).toBe("error");
  expect(deposits.count).toBeNull();
  await act(async () => deposits.identity.retry());
  expect(deposits.count).toBe(2);
  expect(rpc.identityOf).toHaveBeenCalledTimes(2);
  expect(rpc.stopSubs).toHaveBeenCalledTimes(1);
  expect(rpc.entries).toHaveBeenCalledTimes(1);
  expect(rpc.proxies).toHaveBeenCalledTimes(1);
});

it("scopes the badge to the PAPI instance and keeps only ten visible preimages", async () => {
  const getEntries = vi.fn().mockResolvedValue(
    Array.from({ length: 12 }, (_, i) => ({
      keyArgs: [`hash-${i}`],
      value: { value: { deposit: [ADDRESS, 1] } },
    })),
  );
  const checkPallet = () => true;
  useChainSettings.mockReturnValue({ modules, enablePapi: true });
  useContextPapi.mockReturnValue({
    api: { query: { Preimage: { StatusFor: { getEntries } } } },
    checkPallet,
  });
  await show(DEPOSITS, <Details />);
  expect(deposits.preimage.data.items).toHaveLength(10);
  expect(deposits.count).toBe(14);
  expect(rpc.entries).not.toHaveBeenCalled();
  await show(VOTES, <Badge />);
  expect(count).toBe(14);
  useContextPapi.mockReturnValue({ api: { query: {} }, checkPallet });
  await show(VOTES, <Badge />);
  expect(count).toBeNull();
  expect(getEntries).toHaveBeenCalledTimes(1);
  await show(DEPOSITS, <Badge />);
  expect(count).toBe(2);
});

it("releases subscriptions when the shell unmounts", async () => {
  await show(DEPOSITS, <Badge />);
  await act(async () => root.render(null));
  expect(rpc.stopIdentity).toHaveBeenCalledTimes(1);
  expect(rpc.stopSubs).toHaveBeenCalledTimes(1);
});
