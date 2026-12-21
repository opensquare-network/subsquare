// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useProxySearch from "../proxies/hooks/useSearchByAddressIdentity";
import useVestingSearch from "../vesting/hooks/useSearchByAddressIdentity";
import fetchBatchIdentities from "./fetchBatchIdentities";

let root, renders, identityChain;
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ identity: identityChain }),
}));
vi.mock("./fetchBatchIdentities", () => ({ default: vi.fn() }));

const alice = `0x${"Ab".repeat(20)}`;
const bob = `0x${"Bc".repeat(20)}`;
const names = { [alice]: "alice smith", [bob]: "bob" };

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  identityChain = "polkadot";
  fetchBatchIdentities.mockResolvedValue(names);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const current = () => renders.at(-1);
async function advance(ms = 500) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

describe.each([
  {
    name: "vesting",
    useSearch: useVestingSearch,
    rows: [{ account: alice }, { account: bob }],
    accounts: [alice, bob],
  },
  {
    name: "proxies",
    useSearch: useProxySearch,
    rows: [
      { delegator: alice, items: [{ delegatee: "other" }] },
      { delegator: "other", items: [{ delegatee: bob }] },
    ],
    accounts: [alice, bob, "other"],
  },
])("$name search", ({ useSearch, rows, accounts }) => {
  function Probe({ query, items }) {
    renders.push(useSearch(query, items));
    return null;
  }

  async function render(query, items = rows) {
    renders = [];
    await act(async () => root.render(<Probe query={query} items={items} />));
    return renders[0];
  }

  it("debounces exact address matches for 500 ms and returns whole rows", async () => {
    await render(alice.toLowerCase());
    await advance(499);
    expect(current()).toBe(rows);
    await advance(1);
    expect(current()).toEqual([rows[0]]);

    await render(bob.toLowerCase());
    await advance();
    expect(current()).toEqual([rows[1]]);
    await render("");
    await advance();
    expect(current()).toBe(rows);
    expect(fetchBatchIdentities).not.toHaveBeenCalled();
  });

  it("matches partial identity names case-insensitively after typing stops", async () => {
    await render("BOB");
    await advance(300);
    await render("iCe S");
    await advance(499);
    expect(current()).toBe(rows);
    expect(fetchBatchIdentities).not.toHaveBeenCalled();
    await advance(1);
    expect(current()).toEqual([rows[0]]);
    await render("Bo");
    await advance();
    expect(current()).toEqual([rows[1]]);
    await render("missing");
    await advance();
    expect(current()).toEqual([]);
  });

  it("skips blank searches and waits for both a chain and accounts", async () => {
    await render("   ");
    await advance();
    expect(current()).toBe(rows);
    await render("alice", []);
    await advance();
    expect(current()).toEqual([]);
    identityChain = null;
    await render("alice");
    expect(current()).toEqual([]);
    expect(fetchBatchIdentities).not.toHaveBeenCalled();
    identityChain = "polkadot";
    await render("alice");
    expect(current()).toEqual([rows[0]]);
  });

  it("shares one lookup across duplicates, sorting, and name edits", async () => {
    fetchBatchIdentities.mockResolvedValue({ [alice]: "Alice", [bob]: "Al" });
    await render("al", [...rows, rows[0]]);
    await advance();
    expect(current()).toEqual([...rows, rows[0]]);
    const [chain, requested] = fetchBatchIdentities.mock.calls[0];
    expect(chain).toBe(identityChain);
    expect(requested.toSorted()).toEqual(accounts.toSorted());

    const sorted = [{ ...rows[1], updated: true }, rows[0]];
    expect(await render("al", sorted)).toEqual(sorted);
    await render("alice", sorted);
    await advance();
    expect(current()).toEqual([rows[0]]);
    expect(fetchBatchIdentities).toHaveBeenCalledOnce();
  });

  it("hides old names immediately on chain and overlapping account changes", async () => {
    await render("alice");
    await advance();
    expect(current()).toEqual([rows[0]]);

    identityChain = "kusama";
    expect(await render("alice")).toEqual([]);
    expect(fetchBatchIdentities).toHaveBeenLastCalledWith(
      "kusama",
      expect.any(Array),
    );
    expect(current()).toEqual([rows[0]]);

    fetchBatchIdentities.mockRejectedValueOnce(new Error("offline"));
    expect(await render("alice", [rows[0]])).toEqual([]);
    expect(current()).toEqual([]);
    expect(await render("alice")).toEqual([]);
    expect(current()).toEqual([rows[0]]);
  });

  it("ignores late success and failure after returning to the first chain", async () => {
    const first = Promise.withResolvers();
    const second = Promise.withResolvers();
    fetchBatchIdentities
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    await render("alice");
    await advance();
    identityChain = "kusama";
    await render("alice");
    identityChain = "polkadot";
    await render("alice");
    expect(current()).toEqual([rows[0]]);

    await act(async () => first.resolve({ [bob]: "alice" }));
    expect(current()).toEqual([rows[0]]);
    await act(async () => second.reject(new Error("offline")));
    expect(current()).toEqual([rows[0]]);
  });

  it("ignores an earlier failure for the same accounts after a list change", async () => {
    const first = Promise.withResolvers();
    fetchBatchIdentities.mockReturnValueOnce(first.promise);
    await render("alice");
    await advance();
    await render("alice", [...rows].reverse());
    expect(fetchBatchIdentities).toHaveBeenCalledOnce();
    expect(current()).toEqual([]);

    await render("alice", [rows[1]]);
    await render("alice");
    expect(current()).toEqual([rows[0]]);
    await act(async () => first.reject(new Error("offline")));
    expect(current()).toEqual([rows[0]]);
  });

  it("cleans up the debounce and ignores pending failures on unmount", async () => {
    const pending = Promise.withResolvers();
    fetchBatchIdentities.mockReturnValueOnce(pending.promise);
    await render("alice");
    await advance();
    await render("bob");
    act(() => root.render(null));
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => pending.reject(new Error("offline")));
    expect(fetchBatchIdentities).toHaveBeenCalledOnce();
  });
});
