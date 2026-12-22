// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSignerAccount } from "next-common/components/popupWithSigner/context";
import { useContextApi } from "next-common/context/api";
import useAccountNonce from "./useAccountNonce";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: vi.fn(),
}));

let root, account, api, renders;
const idle = { accountNonce: undefined, isLoading: false };
const loading = { accountNonce: undefined, isLoading: true };

function info(value) {
  return { nonce: { toNumber: () => value } };
}

function Probe() {
  renders.push(useAccountNonce());
  return null;
}

async function show(realAddress) {
  useSignerAccount.mockReturnValue({ address: "delegate", realAddress });
  renders = [];
  await act(async () => root.render(<Probe />));
  return { first: renders[0], latest: renders.at(-1) };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  account = vi.fn().mockResolvedValue(info(7));
  api = { query: { system: { account } } };
  useContextApi.mockReturnValue(api);
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("reads the real address once across signer objects and preserves zero", async () => {
  account.mockResolvedValue(info(0));
  const zero = { accountNonce: 0, isLoading: false };
  expect((await show("Alice")).latest).toEqual(zero);
  expect((await show("Alice")).first).toEqual(zero);
  expect(account).toHaveBeenCalledExactlyOnceWith("Alice");
});

it("hides the last nonce on the first render for another address or API", async () => {
  expect((await show("Alice")).latest.accountNonce).toBe(7);
  account.mockResolvedValue(info(8));
  expect(await show("Bob")).toEqual({
    first: loading,
    latest: { accountNonce: 8, isLoading: false },
  });
  useContextApi.mockReturnValue({ ...api });
  account.mockResolvedValue(info(9));
  expect(await show("Bob")).toEqual({
    first: loading,
    latest: { accountNonce: 9, isLoading: false },
  });
  expect(account.mock.calls).toEqual([["Alice"], ["Bob"], ["Bob"]]);
});

it("keeps the current nonce when the previous API responds last", async () => {
  const old = Promise.withResolvers();
  account.mockReturnValueOnce(old.promise);
  await show("Alice");
  useContextApi.mockReturnValue({ ...api });
  await show("Alice");
  await act(async () => old.resolve(info(1)));
  expect(renders.at(-1)).toEqual({ accountNonce: 7, isLoading: false });
});

it("clears the nonce without reading when the address, API or storage is missing", async () => {
  await show("Alice");
  expect((await show(undefined)).first).toEqual(idle);
  await show("Alice");
  useContextApi.mockReturnValue(null);
  expect((await show("Alice")).first).toEqual(idle);
  useContextApi.mockReturnValue({ query: { system: {} } });
  expect(await show("Alice")).toEqual({ first: idle, latest: idle });
  expect(account).toHaveBeenCalledTimes(2);
});

it("stops loading on disconnect and skips decoding the late response", async () => {
  const old = Promise.withResolvers();
  account.mockReturnValueOnce(old.promise);
  expect((await show("Alice")).latest).toEqual(loading);
  useContextApi.mockReturnValue(null);
  expect((await show("Alice")).first).toEqual(idle);
  const toNumber = vi.fn();
  await act(async () => old.resolve({ nonce: { toNumber } }));
  expect(toNumber).not.toHaveBeenCalled();
  expect(renders.at(-1)).toEqual(idle);
});

it("clears a rejected read and recovers on reconnect", async () => {
  await show("Alice");
  account.mockRejectedValueOnce(new Error("offline"));
  expect((await show("Bob")).latest).toEqual(idle);
  useContextApi.mockReturnValue(null);
  await show("Bob");
  useContextApi.mockReturnValue(api);
  expect(await show("Bob")).toEqual({
    first: loading,
    latest: { accountNonce: 7, isLoading: false },
  });
});

it("ignores earlier reads while returning to the same address", async () => {
  const firstAlice = Promise.withResolvers();
  const bob = Promise.withResolvers();
  const current = Promise.withResolvers();
  account
    .mockReturnValueOnce(firstAlice.promise)
    .mockReturnValueOnce(bob.promise)
    .mockReturnValueOnce(current.promise);
  await show("Alice");
  await show("Bob");
  await show("Alice");
  await act(async () => firstAlice.resolve(info(1)));
  expect(renders.at(-1)).toEqual(loading);
  await act(async () => current.resolve(info(2)));
  await act(async () => bob.reject(new Error("late failure")));
  expect(renders.at(-1)).toEqual({ accountNonce: 2, isLoading: false });
});
