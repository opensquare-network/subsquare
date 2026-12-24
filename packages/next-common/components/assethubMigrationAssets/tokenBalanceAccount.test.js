import { describe, expect, it, vi } from "vitest";
import { buildBalanceQuery } from "./liquidPools/utils";
import {
  getTokenAccount,
  normalizeTokenBalance,
  watchTokenAccount,
} from "./tokenBalanceAccount";

function createPapi() {
  return {
    query: {
      System: { Account: { getValue: vi.fn(), watchValue: vi.fn() } },
      Assets: { Account: { getValue: vi.fn(), watchValue: vi.fn() } },
      ForeignAssets: { Account: { getValue: vi.fn(), watchValue: vi.fn() } },
    },
  };
}

describe("token account access", () => {
  it.each([
    [{ type: "native" }, "System", "Account", []],
    [{ type: "asset", assetId: 42 }, "Assets", "Account", [42]],
    [
      { type: "foreign", location: { parents: 1 } },
      "ForeignAssets",
      "Account",
      [{ parents: 1 }],
    ],
  ])(
    "selects the %s account for a single read",
    (token, pallet, storage, args) => {
      const papi = createPapi();
      const getValue = papi.query[pallet][storage].getValue;

      getTokenAccount(papi, token, "alice", "signal");

      expect(getValue).toHaveBeenCalledWith(...args, "alice", {
        signal: "signal",
      });
      // Both liquidity pools and DOT/USD rely on the finalized default.
      buildBalanceQuery(papi, token, "pool");
      expect(getValue).toHaveBeenLastCalledWith(...args, "pool");
      expect(
        Object.values(papi.query)
          .flatMap((query) => query.Account.getValue)
          .filter((read) => read.mock.calls.length > 0),
      ).toHaveLength(1);
    },
  );

  it.each([
    [{ type: "native" }, "System", ["alice"]],
    [{ type: "asset", assetId: 42 }, "Assets", [42, "alice"]],
    [
      { type: "foreign", location: { parents: 1 } },
      "ForeignAssets",
      [{ parents: 1 }, "alice"],
    ],
  ])("selects the %s account for a watch", (token, pallet, args) => {
    const papi = createPapi();

    watchTokenAccount(papi, token, "alice");

    expect(papi.query[pallet].Account.watchValue).toHaveBeenCalledWith(...args);
  });

  it("keeps exact plancks and applies native frozen and non-liquid rules", () => {
    expect(
      normalizeTokenBalance(
        {
          data: { free: 900719925474099312345n, frozen: 12345n },
        },
        "native",
      ),
    ).toBe(900719925474099300000n);
    expect(
      normalizeTokenBalance({ data: { free: 10n, frozen: 20n } }, "native"),
    ).toBe(0n);
    expect(
      normalizeTokenBalance(
        { status: { type: "Frozen" }, balance: 99n },
        "asset",
      ),
    ).toBe(0n);
    expect(
      normalizeTokenBalance(
        { status: { type: "Liquid" }, balance: 900719925474099312345n },
        "foreign",
      ),
    ).toBe(900719925474099312345n);
  });
});
