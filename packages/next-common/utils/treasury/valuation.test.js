import { expect, it } from "vitest";
import { getTreasuryValuation } from "./valuation";

const native = { symbol: "KSM", decimals: 12 };
const ksm = { symbol: "KSM", amount: "1000000000001" };
const usdt = { assetKind: { symbol: "USDT" }, amount: "1100000" };

it("uses the chain's native precision and supports assetKind symbols", () => {
  const result = getTreasuryValuation([ksm, usdt], native, "2.01");
  expect(result.status).toBe("complete");
  expect(result.total.toFixed()).toBe("3.11000000000201");
});

it.each([undefined, null, 0, -1, "bad", Infinity])(
  "keeps the stablecoin subtotal separate when the quote is %s",
  (price) => {
    const result = getTreasuryValuation([ksm, usdt], native, price);
    expect(result.status).toBe("partial");
    expect(result.knownValue.toFixed()).toBe("1.1");
    expect(result.total).toBeNull();
  },
);

it("retains known zero alongside unsupported assets", () => {
  const other = { symbol: "HOLLAR", amount: "1000000000000000000" };
  const result = getTreasuryValuation([other, { ...ksm, amount: 0 }], native);
  expect(result.status).toBe("partial");
  expect(result.knownValue.isZero()).toBe(true);
  expect(result.total).toBeNull();
});

it.each([null, "", "-1", "0.1", "NaN", Number.MAX_SAFE_INTEGER + 1])(
  "rejects invalid base units %s without reporting zero",
  (amount) => {
    expect(getTreasuryValuation([{ ...usdt, amount }], native)).toEqual({
      status: "unavailable",
      total: null,
      knownValue: null,
    });
  },
);
