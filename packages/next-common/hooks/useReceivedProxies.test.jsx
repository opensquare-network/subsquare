// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import { useContextApi } from "next-common/context/api";
import { useChain } from "next-common/context/chain";
import { backendApi } from "next-common/services/nextApi";
import { useScanHeight } from "./scanHeight";
import useReceivedProxies from "./useReceivedProxies";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (chain) => ({ ss58Format: chain === "polkadot" ? 0 : 2 }),
}));
vi.mock("./scanHeight", () => ({ useScanHeight: vi.fn() }));
vi.mock("react-redux", () => ({ useSelector: (select) => select({}) }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  latestHeightSelector: () => 100,
}));

const key = new Uint8Array(32).fill(7);
const bob = encodeAddress(key, 0);
const alias = encodeAddress(key, 42);
const other = encodeAddress(new Uint8Array(32).fill(8), 0);
const alice = {
  delegator: "Alice",
  delegatee: bob,
  proxyType: "Any",
  delay: 0,
};
const carol = { ...alice, delegator: "Carol", delay: 10 };
const idle = { proxies: [], loading: false, failed: false };
const entries = vi.fn();
let root, renders;

function Probe({ address }) {
  renders.push(useReceivedProxies(address));
  return null;
}

async function show(address = bob) {
  renders = [];
  await act(async () => root.render(<Probe address={address} />));
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubEnv("NEXT_PUBLIC_SS58_PREFIX", "");
  root = createRoot(document.createElement("div"));
  useChain.mockReturnValue("polkadot");
  useScanHeight.mockReturnValue(98);
  useContextApi.mockReturnValue({ query: { proxy: { proxies: { entries } } } });
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  ["polkadot", 0],
  ["kusama", 2],
])(
  "queries only the canonical %s delegatee and keeps delayed duplicates",
  async (chain, prefix) => {
    useChain.mockReturnValue(chain);
    backendApi.fetch.mockResolvedValue({
      result: [carol, { ...alice, delegatee: other }, carol, alice],
    });

    expect(await show(alias)).toEqual({
      ...idle,
      proxies: [carol, carol, alice],
    });
    expect(renders[0]).toEqual({ ...idle, loading: true });
    expect(backendApi.fetch).toHaveBeenCalledWith(
      "proxies",
      { delegatee: encodeAddress(key, prefix) },
      { signal: expect.any(AbortSignal) },
    );

    useScanHeight.mockReturnValue(99);
    await show(bob);
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
    expect(entries).not.toHaveBeenCalled();
  },
);

it("does not enumerate storage for an empty result or fetch without a valid address", async () => {
  backendApi.fetch.mockResolvedValue({ result: [] });
  expect(await show(null)).toEqual(idle);
  expect(await show("invalid")).toEqual(idle);
  expect(backendApi.fetch).not.toHaveBeenCalled();

  expect(await show()).toEqual(idle);
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  expect(entries).not.toHaveBeenCalled();
});

it("aborts the previous account query and ignores a late result", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: [] });

  expect(await show()).toEqual({ ...idle, loading: true });
  const { signal } = backendApi.fetch.mock.calls[0][2];
  expect(await show(other)).toEqual(idle);
  expect(signal.aborted).toBe(true);
  await act(async () => pending.resolve({ result: [alice] }));
  expect(renders.at(-1)).toEqual(idle);
});

it("clears the previously loaded account immediately on a switch", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: [alice] })
    .mockResolvedValueOnce({ result: [] });

  expect((await show()).proxies).toEqual([alice]);
  expect(await show(other)).toEqual(idle);
  expect(renders[0]).toEqual({ ...idle, loading: true });
});

it.each([{ error: { message: "offline" } }, { result: null }])(
  "falls back to RPC on an unavailable index (%#)",
  async (response) => {
    backendApi.fetch.mockResolvedValue(response);
    const def = {
      delegate: alias,
      proxyType: "Any",
      delay: { toNumber: () => 10 },
    };
    entries.mockResolvedValue([
      [{ args: ["Carol"] }, [[def, { ...def, delegate: other }, def]]],
    ]);

    expect(await show()).toEqual({
      ...idle,
      proxies: [carol, carol].map((row) => ({ ...row, delegatee: alias })),
    });
    expect(entries).toHaveBeenCalledTimes(1);
  },
);

it("drops a stale result, accepts an empty RPC snapshot and refetches on recovery", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: [alice] })
    .mockResolvedValueOnce({ result: [carol] });
  entries.mockResolvedValue([]);
  expect((await show()).proxies).toEqual([alice]);

  useScanHeight.mockReturnValue(50);
  expect(await show()).toEqual(idle);
  expect(renders[0]).toEqual({ ...idle, loading: true });
  useScanHeight.mockReturnValue(51);
  await show();
  expect(entries).toHaveBeenCalledTimes(1);
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);

  useScanHeight.mockReturnValue(99);
  expect((await show()).proxies).toEqual([carol]);
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});

it("reports failure when neither source succeeds", async () => {
  backendApi.fetch.mockRejectedValue(new Error("offline"));
  entries.mockRejectedValue(new Error("unavailable"));
  expect(await show()).toEqual({ ...idle, failed: true });
});

it("can use the index while the node connects and the scan height is unknown", async () => {
  useContextApi.mockReturnValue(null);
  useScanHeight.mockReturnValue(null);
  backendApi.fetch.mockResolvedValue({ result: [alice] });

  expect((await show()).proxies).toEqual([alice]);
});

it("keeps the existing source priority on other chains", async () => {
  useChain.mockReturnValue("collectives");
  backendApi.fetch.mockResolvedValue({ result: [alice] });
  entries.mockResolvedValue([]);
  expect(await show()).toEqual(idle);
  expect(backendApi.fetch).toHaveBeenCalledWith("proxies");

  useContextApi.mockReturnValue(null);
  expect((await show()).proxies).toEqual([alice]);
});
