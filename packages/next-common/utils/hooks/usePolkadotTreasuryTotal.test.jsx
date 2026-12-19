// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import usePolkadotTreasuryTotal from "./usePolkadotTreasuryTotal";
import useQueryAssetHubAssets from "next-common/hooks/assetHub/useQueryAssetHubAssets";
import { StatemintTreasuryAccount } from "next-common/hooks/treasury/useAssetHubTreasuryBalance";

let hub, root, renders;
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: () => hub,
}));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/context/treasury", () => ({
  useTreasuryPapiPallet: () => "Treasury",
}));
vi.mock("next-common/utils/isEvmChain", () => ({ default: () => false }));
vi.mock("next-common/services/address", () => ({
  encodeAddressToChain: () => "relay",
}));
vi.mock("polkadot-api", () => ({
  Binary: {
    fromText: (text) => Uint8Array.from(new TextEncoder().encode(text)),
  },
}));

function createApi(dot, usdt, usdc) {
  const system = vi.fn().mockResolvedValue({ data: { free: dot } });
  const assets = vi.fn(async (id) => ({ balance: id === 1984 ? usdt : usdc }));
  return {
    constants: { Treasury: {} },
    query: {
      System: { Account: { getValue: system } },
      Assets: {
        Account: { getValue: assets },
        Metadata: { getValue: async () => ({ decimals: 6 }) },
      },
    },
  };
}

function Totals({ api }) {
  renders.push(usePolkadotTreasuryTotal(api));
  return null;
}

function Asset({ id, address }) {
  renders.push(useQueryAssetHubAssets(id, address));
  return null;
}

async function render(element) {
  renders = [];
  await act(async () => root.render(element));
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  hub = createApi(1n, 2n, 3n);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("adds raw units exactly and only reads each asset once per account", async () => {
  const api = createApi(90071992547409932n, 13n, 24n);
  const summary = <Totals api={api} />;
  expect(await render(summary)).toMatchObject({
    treasuryAccount: "relay",
    relayChainTreasuryBalance: "90071992547409932",
    totalNativeFree: "90071992547409933",
    totalUsdtBalance: "15",
    totalUsdcBalance: "27",
    isNativeLoading: false,
    isUsdtLoading: false,
    isUsdcLoading: false,
  });
  await render(<Totals api={api} />);
  for (const [source, address] of [
    [api, "relay"],
    [hub, StatemintTreasuryAccount],
  ]) {
    expect(
      source.query.System.Account.getValue,
    ).toHaveBeenCalledExactlyOnceWith(address);
    expect(source.query.Assets.Account.getValue.mock.calls).toEqual([
      [1984, address],
      [1337, address],
    ]);
  }
});

it("hides stale amounts immediately and ignores an old response after A to B to A", async () => {
  const api = createApi(4n, 5n, 6n);
  const old = Promise.withResolvers();
  api.query.Assets.Account.getValue.mockReturnValueOnce(old.promise);
  const pending = await render(<Totals api={api} />);
  expect(pending.isUsdtLoading).toBe(true);
  expect(pending.totalUsdcBalance).toBe("9");
  expect(pending.isUsdcLoading).toBe(false);
  await render(<Totals api={createApi(20n, 30n, 40n)} />);
  const result = await render(<Totals api={api} />);
  expect(renders[0]).toMatchObject({
    isNativeLoading: true,
    isUsdtLoading: true,
    isUsdcLoading: true,
  });
  expect(result).toMatchObject({
    totalNativeFree: "5",
    totalUsdtBalance: "7",
    totalUsdcBalance: "9",
  });
  await act(async () => old.resolve({ balance: 99n }));
  expect(renders.at(-1)).toEqual(result);
});

it("distinguishes missing asset accounts from rejected reads on either chain", async () => {
  const api = createApi(0n, 0n, 0n);
  api.query.Assets.Account.getValue
    .mockRejectedValueOnce(new Error("USDT offline"))
    .mockResolvedValueOnce(undefined);
  expect(await render(<Totals api={api} />)).toMatchObject({
    totalNativeFree: "1",
    totalUsdtBalance: null,
    isUsdtLoading: false,
    totalUsdcBalance: "3",
  });
  hub = createApi(0n, 0n, 0n);
  hub.query.Assets.Account.getValue
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(new Error("USDC offline"));
  expect(await render(<Totals api={createApi(0n, 0n, 0n)} />)).toMatchObject({
    totalNativeFree: "0",
    totalUsdtBalance: "0",
    totalUsdcBalance: null,
    isUsdcLoading: false,
  });
});

it("settles every dependent balance when account derivation fails", async () => {
  const api = createApi(10n, 20n, 30n);
  api.constants.Treasury.PalletId = vi
    .fn()
    .mockRejectedValue(new Error("offline"));
  expect(await render(<Totals api={api} />)).toMatchObject({
    totalNativeFree: null,
    totalUsdtBalance: null,
    totalUsdcBalance: null,
    isNativeLoading: false,
    isUsdtLoading: false,
    isUsdcLoading: false,
  });
  expect(api.query.Assets.Account.getValue).not.toHaveBeenCalled();
});

it("discards old Asset Hub DOT reads and recovers after a failed lookup", async () => {
  const api = createApi(1n, 2n, 3n);
  const old = Promise.withResolvers();
  hub.query.System.Account.getValue.mockReturnValueOnce(old.promise);
  await render(<Totals api={api} />);
  hub = createApi(2n, 3n, 4n);
  hub.query.System.Account.getValue.mockRejectedValueOnce(new Error("offline"));
  expect(await render(<Totals api={api} />)).toMatchObject({
    totalNativeFree: null,
    isNativeLoading: false,
    totalUsdtBalance: "5",
  });
  hub = createApi(3n, 4n, 5n);
  expect((await render(<Totals api={api} />)).totalNativeFree).toBe("4");
  await act(async () => old.resolve({ data: { free: 99n } }));
  expect(renders.at(-1).totalNativeFree).toBe("4");
});

it("scopes Asset Hub balances to both asset and address", async () => {
  const old = Promise.withResolvers();
  hub.query.Assets.Account.getValue.mockReturnValueOnce(old.promise);
  await render(<Asset id={1984} address="first" />);
  await render(<Asset id={1337} address="first" />);
  const result = await render(<Asset id={1337} address="second" />);
  expect(renders[0].isLoading).toBe(true);
  expect(result).toMatchObject({ balance: "3", decimals: 6, isLoading: false });
  await act(async () => old.resolve({ balance: 77n }));
  expect(renders.at(-1)).toEqual(result);
});
