import { describe, expect, it } from "vitest";
import { formatAmount, formatPermillPercent, formatPrice } from "./utils";

describe("pool prices", () => {
  it.each([
    [100000, "100000"],
    [123450, "123450"],
    [123456, "123456"],
    [123449.9, "123450"],
    [999999.9, "1000000"],
    [1000000, "1000000"],
    ["1000000.005", "1000000.01"],
    ["12345678901234567890.90", "12345678901234567890.9"],
    ["1.23000", "1.23"],
    ["0.000001", "0.000001"],
    ["0.00000001234", "0.0000000123"],
  ])("formats %s as %s", (price, expected) => {
    expect(formatPrice(price)).toBe(expected);
  });

  it.each([null, undefined, 0, NaN, Infinity])(
    "leaves %s unavailable",
    (price) => {
      expect(formatPrice(price)).toBeNull();
    },
  );

  it("preserves whole units and percentage digits with zero decimal places", () => {
    expect(formatAmount(1200, 0)).toBe("1200");
    expect(formatPermillPercent(1_000_000, 0)).toBe("100%");
  });
});

describe("formatPermillPercent", () => {
  it("formats a Permill as a percent", () => {
    expect(formatPermillPercent(3000)).toBe("0.3%");
    expect(formatPermillPercent(1_000_000)).toBe("100%");
    expect(formatPermillPercent(0)).toBe("0%");
    expect(formatPermillPercent(null)).toBeNull();
  });
});
