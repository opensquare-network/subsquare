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
  },
  {
    name: "proxies",
    useSearch: useProxySearch,
    rows: [
      { delegator: alice, items: [{ delegatee: "other" }] },
      { delegator: "other", items: [{ delegatee: bob }] },
    ],
  },
])("$name search", ({ useSearch, rows }) => {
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
  });

  it("matches partial identity names case-insensitively after typing stops", async () => {
    await render("BOB");
    await advance(300);
    await render("iCe S");
    await advance(499);
    expect(current()).toBe(rows);
    await advance(1);
    expect(current()).toEqual([rows[0]]);
    await render("Bo");
    await advance();
    expect(current()).toEqual([rows[1]]);
    await render("missing");
    await advance();
    expect(current()).toEqual([]);
  });
});
