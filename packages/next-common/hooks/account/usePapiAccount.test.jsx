// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePapiAccount } from "./usePapiAccount";

let root, context, current, first;
vi.mock("next-common/context/papi", () => ({ useContextPapi: () => context }));

function storage() {
  const watches = [];
  return {
    getValue: vi.fn(),
    watchValue: vi.fn(() => ({
      subscribe(next) {
        const unsubscribe = vi.fn();
        watches.push({ next, unsubscribe });
        return { unsubscribe };
      },
    })),
    watches,
    emit(hash, value, number = 10) {
      act(() => watches.at(-1).next({ block: { hash, number }, value }));
    },
  };
}

function connect(optional = true) {
  const account = storage();
  const locks = storage();
  const ledger = storage();
  context = {
    api: {
      query: {
        System: { Account: account },
        Balances: { Locks: locks },
        Staking: { Ledger: ledger },
      },
    },
    checkPallet: (name) => name === "System" || optional,
  };
  return { account, locks, ledger };
}

function Probe({ address }) {
  current = usePapiAccount(address);
  first ??= current;
  return null;
}

function render(address = "alice") {
  first = null;
  act(() => root.render(<Probe address={address} />));
  return first;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("only publishes complete hashes across a fork and a rollback", () => {
  const { account, locks, ledger } = connect();
  render();
  account.emit("A", { nonce: 1 });
  locks.emit("B", [{ amount: 2n }, { amount: 5n }]);
  ledger.emit("B", { active: 3n });
  expect(current).toEqual({ data: null, isLoading: true });
  const value = { nonce: 2 };
  account.emit("B", value);
  const snapshot = current.data;
  expect(snapshot).toEqual({
    account: value,
    lockedBalance: 5n,
    stakingLedger: { active: 3n },
  });
  account.emit("C", { nonce: 3 });
  ledger.emit("C", undefined);
  expect(current.data).toBe(snapshot);
  locks.emit("C", undefined);
  expect(current.data).toEqual({
    account: { nonce: 3 },
    lockedBalance: 0n,
    stakingLedger: null,
  });
  locks.emit("parent", [{ amount: 1n }], 9);
  ledger.emit("parent", undefined, 9);
  account.emit("parent", value, 9);
  expect(current.data).toEqual({
    account: value,
    lockedBalance: 1n,
    stakingLedger: null,
  });
});

it("uses the pinned provider once and discards its reply after returning to live", async () => {
  const { account, locks, ledger } = connect();
  context.blockHash = "history";
  const pending = Promise.withResolvers();
  account.getValue.mockReturnValue(pending.promise);
  render();
  for (const entry of [account, locks, ledger]) {
    expect(entry.getValue).toHaveBeenCalledExactlyOnceWith("alice");
    expect(entry.watchValue).not.toHaveBeenCalled();
  }
  const live = connect(false);
  render();
  live.account.emit("A", { nonce: 1 });
  await act(async () => pending.resolve({ nonce: 0 }));
  expect(current.data.account.nonce).toBe(1);
});

it("watches each supported key once at best and reuses unchanged data", () => {
  const { account, locks, ledger } = connect();
  const value = { nonce: 0 };
  render();
  function publish(hash) {
    account.emit(hash, value);
    locks.emit(hash, undefined);
    ledger.emit(hash, undefined);
  }
  publish("A");
  const previous = current.data;
  render();
  publish("B");
  expect(current.data).toBe(previous);
  render(null);
  for (const entry of [account, locks, ledger]) {
    expect(entry.watchValue).toHaveBeenCalledExactlyOnceWith("alice", {
      at: "best",
    });
    expect(entry.getValue).not.toHaveBeenCalled();
    expect(entry.watches[0].unsubscribe).toHaveBeenCalledOnce();
  }
});

it("isolates wallet and node switches, including late events on returning to alice", () => {
  const { account, locks, ledger } = connect(false);
  render();
  account.emit("A", { nonce: 1 });
  expect(current.data).toEqual({
    account: { nonce: 1 },
    lockedBalance: 0n,
    stakingLedger: null,
  });
  expect(locks.watchValue).not.toHaveBeenCalled();
  expect(ledger.watchValue).not.toHaveBeenCalled();
  expect(render("bob").data).toBeNull();
  expect(render().data).toBeNull();
  account.emit("B", { nonce: 2 });
  act(() =>
    account.watches[0].next({ block: { hash: "A" }, value: { nonce: 1 } }),
  );
  expect(current.data.account.nonce).toBe(2);
  const next = connect(false);
  expect(render().data).toBeNull();
  account.emit("C", { nonce: 3 });
  expect(current.data).toBeNull();
  next.account.emit("D", { nonce: 0 });
  context.api = null;
  expect(render().data).toBeNull();
  expect(next.account.watches[0].unsubscribe).toHaveBeenCalledOnce();
});
