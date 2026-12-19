import { expect, it } from "vitest";
import { calculateBountiesSummary } from "./bountiesSummary";

it("sums repeated statuses exactly, keeping Proposed out of the grand total", () => {
  const { groupedTotal, totalBalance } = calculateBountiesSummary([
    { state: "Funded", amount: "900719925474099312345678" },
    { state: "Active", amount: 4n },
    { state: "Active", amount: "0x10" },
    { state: "Approved", amount: 3 },
    { state: "Proposed", amount: 15 },
    { state: "PendingPayout", amount: 12 },
  ]);
  expect(groupedTotal.Active.count).toBe(2);
  expect(groupedTotal.Active.total.toFixed()).toBe("20");
  expect(groupedTotal.Proposed.total.toFixed()).toBe("15");
  expect(totalBalance.toFixed()).toBe("900719925474099312345701");
});

it.each([null, undefined, "", -1n, false, 1.5, "NaN", 2 ** 53])(
  "rejects missing or invalid amounts (%s)",
  (amount) => {
    expect(() =>
      calculateBountiesSummary([{ state: "Active", amount }]),
    ).toThrow();
  },
);
