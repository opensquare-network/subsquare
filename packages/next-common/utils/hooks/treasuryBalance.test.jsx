// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useTreasuryFree, { useTreasuryAccount } from "./useTreasuryFree";

let chain, pallet, evm, root, renders;
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/context/treasury", () => ({
  useTreasuryPallet: () => pallet,
}));
vi.mock("next-common/utils/isEvmChain", () => ({ default: () => evm }));
vi.mock("next-common/services/address", () => ({
  encodeAddressToChain: (bytes, chain) =>
    `${chain}/${new TextDecoder().decode(bytes.slice(0, 12))}`,
}));

function createApi(id = "py/trsry") {
  const toU8a = vi.fn(() => Uint8Array.from(new TextEncoder().encode(id)));
  const system = vi.fn().mockResolvedValue({ data: { free: 21n } });
  const tokens = vi.fn().mockResolvedValue({ free: 42n });
  const api = {
    consts: { treasury: { palletId: { toU8a } } },
    query: { system: { account: system }, tokens: { accounts: tokens } },
  };
  return { api, system, tokens, toU8a };
}

function Balance({ api }) {
  renders.push(useTreasuryFree(api));
  return null;
}

function Account({ api }) {
  renders.push(useTreasuryAccount(api));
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
  pallet = "treasury";
  evm = false;
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("derives the account synchronously for direct callers without a balance read", async () => {
  const { api, system, toU8a } = createApi("py/other");
  await render(<Account api={api} />);
  expect(renders).toEqual(["polkadot/modlpy/other"]);
  expect(toU8a).toHaveBeenCalledExactlyOnceWith(true);
  chain = "hydration";
  pallet = "communityTreasury";
  await render(<Account api={api} />);
  expect(renders).toEqual(["hydration/modlpy/trsry"]);
  expect(await render(<Account api={null} />)).toBeUndefined();
  expect(system).not.toHaveBeenCalled();
});

it("never sends the previous address to a new API or renders the previous balance", async () => {
  const first = createApi();
  const next = createApi("py/other");
  const balance = Promise.withResolvers();
  next.system.mockReturnValue(balance.promise);
  expect(await render(<Balance api={first.api} />)).toMatchObject({
    free: "21",
    isLoading: false,
  });
  await render(<Balance api={next.api} />);
  expect(renders[0]).toEqual({
    treasuryAccount: "polkadot/modlpy/other",
    free: 0,
    isLoading: true,
  });
  expect(next.system).toHaveBeenCalledExactlyOnceWith("polkadot/modlpy/other");
  await act(async () => balance.resolve({ data: { free: 0n } }));
  expect(renders.at(-1)).toMatchObject({ free: "0", isLoading: false });
  expect(await render(<Balance api={null} />)).toEqual({
    treasuryAccount: undefined,
    free: 0,
    isLoading: true,
  });
});

it("keeps a replacement API pending when an old read for the same account fails", async () => {
  const first = createApi();
  const next = createApi();
  const old = Promise.withResolvers();
  const current = Promise.withResolvers();
  first.system.mockReturnValue(old.promise);
  next.system.mockReturnValue(current.promise);
  await render(<Balance api={first.api} />);
  await render(<Balance api={next.api} />);
  await act(async () => old.reject(new Error("obsolete")));
  expect(renders.at(-1)).toMatchObject({ free: 0, isLoading: true });
  await act(async () => current.reject(new Error("offline")));
  expect(renders.at(-1)).toMatchObject({ free: null, isLoading: false });
});

it("isolates equal addresses across pallet changes and ignores late reads after switching back", async () => {
  const { api, system } = createApi();
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  system.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  await render(<Balance api={api} />);
  pallet = "communityTreasury";
  await render(<Balance api={api} />);
  pallet = "treasury";
  const latest = await render(<Balance api={api} />);
  expect(renders[0]).toMatchObject({ free: 0, isLoading: true });
  expect(system).toHaveBeenCalledTimes(3);
  expect(latest).toMatchObject({ free: "21", isLoading: false });
  await act(async () => first.resolve({ data: { free: 99n } }));
  await act(async () => second.resolve({ data: { free: 100n } }));
  expect(renders.at(-1)).toEqual(latest);
});

it("switches fixed accounts immediately and uses legacy Tokens arguments only for KINT and INTR", async () => {
  const { api, tokens, system, toU8a } = createApi();
  for (const [name, token, address] of [
    ["kintsugi", "KINT", "a3cgeH7D28bBsHY4hGLzxkMFUcFQmjGgDa2kmxg3D9Z6AyhtL"],
    ["interlay", "INTR", "wd9yNSwR7YL4Y4PEtY4pUxYR2jeVdsgwyoN8fwVc9196VMAt4"],
  ]) {
    chain = name;
    expect(await render(<Balance api={api} />)).toEqual({
      treasuryAccount: address,
      free: "42",
      isLoading: false,
    });
    expect(renders[0]).toEqual({
      treasuryAccount: address,
      free: 0,
      isLoading: true,
    });
    expect(tokens).toHaveBeenCalledExactlyOnceWith(address, { token });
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
  expect(tokens).not.toHaveBeenCalled();
  expect(toU8a).not.toHaveBeenCalled();
  expect(await render(<Account api={null} />)).toBe(address);
});

it("keeps the default raw EVM account stable and large balances exact", async () => {
  evm = true;
  const { api, system } = createApi();
  delete api.consts.treasury.palletId;
  system.mockResolvedValue({ data: { free: 900719925474099312345n } });
  const address = new Uint8Array(32);
  address.set(new TextEncoder().encode("modlpy/trsry"));
  const result = await render(<Balance api={api} />);
  expect(result).toEqual({
    treasuryAccount: address,
    free: "900719925474099312345",
    isLoading: false,
  });
  expect((await render(<Balance api={api} />)).treasuryAccount).toBe(
    result.treasuryAccount,
  );
  expect(system).toHaveBeenCalledExactlyOnceWith(address);
});

it("settles missing and rejected reads as unavailable, distinct from zero and loading", async () => {
  const { api, tokens } = createApi();
  delete api.query.system.account;
  const failed = { free: null, isLoading: false };
  expect(await render(<Balance api={api} />)).toMatchObject(failed);
  chain = "interlay";
  tokens.mockRejectedValue(new Error("offline"));
  expect(await render(<Balance api={api} />)).toMatchObject(failed);
});

it("does not query a guessed address when pallet ID decoding fails", async () => {
  const { api, system, toU8a } = createApi();
  toU8a.mockImplementation(() => {
    throw new Error("decode failed");
  });
  expect(await render(<Balance api={api} />)).toEqual({
    treasuryAccount: undefined,
    free: null,
    isLoading: false,
  });
  expect(system).not.toHaveBeenCalled();
});
