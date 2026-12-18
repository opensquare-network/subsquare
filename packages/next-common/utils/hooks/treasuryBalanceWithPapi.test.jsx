// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import BigNumber from "bignumber.js";
import useTreasuryFreeWithPapi from "./useTreasuryFreeWithPapi";
import useTreasuryBurnWithPapi, {
  calculateBurnAmount,
} from "./useTreasuryBurnWithPapi";

let chain, pallet, evm, root, renders;
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/context/treasury", () => ({
  useTreasuryPapiPallet: () => pallet,
}));
vi.mock("next-common/utils/isEvmChain", () => ({ default: () => evm }));
vi.mock("next-common/services/address", () => ({
  encodeAddressToChain: (bytes, chain) =>
    `${chain}/${new TextDecoder().decode(bytes.slice(0, 12))}`,
}));

// Keep the mocked PAPI byte arrays in the same realm as @polkadot/util.
vi.mock("polkadot-api", () => ({ Binary: { fromText: id } }));
function id(text) {
  return Uint8Array.from(new TextEncoder().encode(text));
}
const pending = { free: 0, treasuryAccount: undefined, isLoading: true };

function createApi() {
  const PalletId = vi.fn().mockResolvedValue(id("py/trsry"));
  const Burn = vi.fn().mockResolvedValue(50000);
  const system = vi.fn().mockResolvedValue({ data: { free: 21n } });
  const tokens = vi.fn().mockResolvedValue({ free: 42n });
  const api = {
    constants: { Treasury: { PalletId, Burn } },
    query: {
      System: { Account: { getValue: system } },
      Tokens: { Accounts: { getValue: tokens } },
    },
  };
  return { api, PalletId, Burn, system, tokens };
}

function Balance({ api }) {
  renders.push(useTreasuryFreeWithPapi(api));
  return null;
}

function BurnAmount({ api, free }) {
  renders.push(useTreasuryBurnWithPapi(api, free));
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
  chain = "polkadot";
  pallet = "Treasury";
  evm = false;
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("never sends a previous account to a new node or renders its balance", async () => {
  const first = createApi();
  const next = createApi();
  const account = Promise.withResolvers();
  next.PalletId.mockReturnValue(account.promise);
  expect(await render(<Balance api={first.api} />)).toEqual({
    free: "21",
    treasuryAccount: "polkadot/modlpy/trsry",
    isLoading: false,
  });
  await render(<Balance api={next.api} />);
  expect(next.system).not.toHaveBeenCalled();
  expect(renders[0]).toEqual(pending);
  await act(async () => account.resolve(id("py/other")));
  expect(next.system).toHaveBeenCalledExactlyOnceWith("polkadot/modlpy/other");

  expect(await render(<Balance api={null} />)).toEqual(pending);
  const balance = Promise.withResolvers();
  next.system.mockReturnValue(balance.promise);
  await render(<Balance api={next.api} />);
  expect(renders[0]).toEqual(pending);
  expect(renders.at(-1)).toEqual({
    ...pending,
    treasuryAccount: "polkadot/modlpy/other",
  });
  await act(async () => balance.resolve({ data: { free: 0n } }));
  expect(renders.at(-1)).toMatchObject({ free: "0", isLoading: false });
});

it("ignores an obsolete pallet ID and a late balance after chain and pallet changes", async () => {
  const { api, PalletId, system } = createApi();
  const oldId = Promise.withResolvers();
  const oldBalance = Promise.withResolvers();
  PalletId.mockReturnValueOnce(oldId.promise);
  system.mockReturnValueOnce(oldBalance.promise);
  await render(<Balance api={api} />);
  chain = "kusama";
  await render(<Balance api={api} />);
  expect(system).toHaveBeenCalledExactlyOnceWith("kusama/modlpy/trsry");

  pallet = "CommunityTreasury";
  api.constants[pallet] = { PalletId: async () => id("py/other") };
  const latest = await render(<Balance api={api} />);
  expect(renders[0]).toEqual(pending);
  expect(latest).toEqual({
    treasuryAccount: "kusama/modlpy/other",
    free: "21",
    isLoading: false,
  });
  await act(async () => oldBalance.resolve({ data: { free: 77n } }));
  await act(async () => oldId.resolve(id("py/stale")));
  expect(system).toHaveBeenCalledTimes(2);
  expect(renders.at(-1)).toEqual(latest);
});

it("switches fixed addresses synchronously and keeps Tokens and System distinct", async () => {
  const { api, tokens, system, PalletId } = createApi();
  for (const [name, ticker, address] of [
    ["kintsugi", "KINT", "a3cgeH7D28bBsHY4hGLzxkMFUcFQmjGgDa2kmxg3D9Z6AyhtL"],
    ["interlay", "INTR", "wd9yNSwR7YL4Y4PEtY4pUxYR2jeVdsgwyoN8fwVc9196VMAt4"],
  ]) {
    chain = name;
    expect(await render(<Balance api={api} />)).toEqual({
      treasuryAccount: address,
      free: "42",
      isLoading: false,
    });
    expect(tokens).toHaveBeenCalledExactlyOnceWith(address, {
      type: "Token",
      value: { type: ticker },
    });
    tokens.mockClear();
  }
  chain = "collectives";
  const address = "16VcQSRcMFy6ZHVjBvosKmo7FKqTb8ZATChDYo8ibutzLnos";
  system.mockResolvedValue(undefined);
  expect(await render(<Balance api={api} />)).toEqual({
    treasuryAccount: address,
    free: "0",
    isLoading: false,
  });
  expect(system).toHaveBeenCalledExactlyOnceWith(address);
  expect(PalletId).not.toHaveBeenCalled();
});

it("uses 32 raw EVM bytes with the default pallet ID and preserves large balances", async () => {
  const { api, system } = createApi();
  evm = true;
  delete api.constants.Treasury.PalletId;
  system.mockResolvedValue({ data: { free: 900719925474099312345n } });
  const address = new Uint8Array(32);
  address.set(id("modlpy/trsry"));
  expect(await render(<Balance api={api} />)).toEqual({
    treasuryAccount: address,
    free: "900719925474099312345",
    isLoading: false,
  });
  expect(system).toHaveBeenCalledExactlyOnceWith(address);
});

it("settles an account error without guessing an address or querying System", async () => {
  const { api, PalletId, system } = createApi();
  PalletId.mockRejectedValue(new Error("offline"));
  expect(await render(<Balance api={api} />)).toEqual({
    treasuryAccount: undefined,
    free: null,
    isLoading: false,
  });
  expect(system).not.toHaveBeenCalled();
});

it("keeps loading after a stale rejection and settles the current failure", async () => {
  const { api, system } = createApi();
  const old = Promise.withResolvers();
  const current = Promise.withResolvers();
  system.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
  await render(<Balance api={api} />);
  // Even when the pallet IDs match, the second balance belongs to a new request.
  pallet = "CommunityTreasury";
  await render(<Balance api={api} />);
  expect(system).toHaveBeenCalledTimes(2);
  await act(async () => old.reject(new Error("old")));
  expect(renders.at(-1)).toMatchObject({ free: 0, isLoading: true });
  await act(async () => current.reject(new Error("current")));
  expect(renders.at(-1)).toMatchObject({ free: null, isLoading: false });

  chain = "interlay";
  delete api.query.Tokens;
  expect(await render(<Balance api={api} />)).toMatchObject({
    free: null,
    isLoading: false,
  });
});

it("never starts a balance read for an account resolved after unmount", async () => {
  const { api, PalletId, system } = createApi();
  const account = Promise.withResolvers();
  PalletId.mockReturnValue(account.promise);
  await render(<Balance api={api} />);
  await render(null);
  await act(async () => account.resolve(id("py/other")));
  expect(system).not.toHaveBeenCalled();
});

it("calculates parts per million exactly for fractional and zero amounts", () => {
  expect(calculateBurnAmount(333333, "9007199254740993")).toBe(
    "3002396749180579.419669",
  );
  expect(calculateBurnAmount(0, "9007199254740993")).toBe("0");
  expect(calculateBurnAmount(1000000, 0n)).toBe("0");
  expect(calculateBurnAmount(undefined, "1")).toBe("0");
});

it("applies the current balance to a single pending Burn read without losing precision", async () => {
  const { api, Burn } = createApi();
  const rate = Promise.withResolvers();
  Burn.mockReturnValue(rate.promise);
  await render(<BurnAmount api={api} free={0} />);
  const large = new BigNumber("900719925474099312345");
  await render(<BurnAmount api={api} free={large} />);
  await act(async () => rate.resolve(1));
  expect(renders.at(-1)).toBe("900719925474099.312345");
  expect(await render(<BurnAmount api={api} free="0" />)).toBe("0");
  expect(await render(<BurnAmount api={api} free="1" />)).toBe("0.000001");
  expect(Burn).toHaveBeenCalledOnce();
});

it("isolates Burn by API and pallet, including zero and rejected rates", async () => {
  const first = createApi();
  const next = createApi();
  const stale = Promise.withResolvers();
  next.Burn.mockReturnValue(stale.promise);
  expect(await render(<BurnAmount api={first.api} free="10" />)).toBe("0.5");
  expect(await render(<BurnAmount api={next.api} free="10" />)).toBeUndefined();
  pallet = "CommunityTreasury";
  next.api.constants[pallet] = { Burn: async () => 25000 };
  expect(await render(<BurnAmount api={next.api} free="10" />)).toBe("0.25");
  await act(async () => stale.resolve(1000000));
  expect(renders.at(-1)).toBe("0.25");
  pallet = "Treasury";
  next.Burn.mockRejectedValue(new Error("offline"));
  expect(await render(<BurnAmount api={next.api} free="10" />)).toBeNull();
  expect(await render(<BurnAmount api={first.api} free="10" />)).toBe("0.5");
  expect(await render(<BurnAmount api={null} free="10" />)).toBeUndefined();
  first.Burn.mockResolvedValue(0);
  expect(await render(<BurnAmount api={first.api} free={null} />)).toBeNull();
  expect(await render(<BurnAmount api={first.api} free="10" />)).toBe("0");
  expect(first.Burn).toHaveBeenCalledTimes(3);
});
