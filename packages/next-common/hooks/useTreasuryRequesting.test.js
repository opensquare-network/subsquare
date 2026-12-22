import { expect, it, vi } from "vitest";
import BigNumber from "bignumber.js";
import { cumulativeFiatAmount } from "./useTreasuryRequesting";

vi.mock("next-common/services/fetchTreasuryRequesting", () => ({}));
vi.mock("./useFiatPrice", () => ({}));
vi.mock("next-common/context/chain", () => ({}));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ symbol: "DOT", decimals: 10 }),
}));

const usdc = { symbol: "USDC", amount: "181650000000" };
const dot = { symbol: "DOT", amount: "10000000000" };

it("values USDC and USDT without a native token quote", () => {
  const usdt = { symbol: "USDT", amount: "2000001" };
  expect(cumulativeFiatAmount([usdc, usdt]).toFixed()).toBe("181652.000001");
});

it("returns a BigNumber without rounding base units or the quote", () => {
  const large = { symbol: "DOT", amount: "90071992547409930000000001" };
  const value = cumulativeFiatAmount([large, usdc], "1.25");
  expect(BigNumber.isBigNumber(value)).toBe(true);
  expect(value.toFixed()).toBe("11258999068607891.250000000125");
});

it("preserves confirmed zero even without a quote", () => {
  expect(cumulativeFiatAmount([]).isZero()).toBe(true);
  expect(cumulativeFiatAmount([{ ...dot, amount: 0 }]).isZero()).toBe(true);
  expect(cumulativeFiatAmount([usdc, { ...dot, amount: "0" }]).toFixed()).toBe(
    "181650",
  );
});

it("does not report missing native prices as zero or a complete total", () => {
  expect(cumulativeFiatAmount([dot])).toBeNull();
  expect(cumulativeFiatAmount([dot, usdc], null)).toBeNull();
});

it.each([{ symbol: "OTHER", amount: "1" }, { ...dot, amount: "bad" }, null])(
  "does not silently drop an unpriceable spend %j",
  (spend) => {
    expect(cumulativeFiatAmount([usdc, spend], 2)).toBeNull();
  },
);
