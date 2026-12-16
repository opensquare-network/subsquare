import { expect, it } from "vitest";
import { compactBountyStatistics, getBountyPayoutPage } from "./statistics";

function group(childBounties, totalPayoutFiatValue = "42.00") {
  return { totalPayoutFiatValue, totalPayout: "10000000000", childBounties };
}

it("shares identical payouts without merging different fees, heights or group totals", () => {
  const payment = {
    index: 0,
    blockHeight: 0,
    payoutFiatValue: "42.000000000000000010",
  };
  const fee = { ...payment, payoutFiatValue: "0.05" };
  const reused = { ...payment, blockHeight: 99 };
  const source = {
    categories: {
      curator: group([fee], "0.05"),
      others: group([payment, reused], "84.00"),
    },
    beneficiaries: { alice: group([{ ...payment }, reused], "84.00") },
    curators: { bob: group([fee], "0.05"), carol: group([], "12.34") },
  };
  const original = structuredClone(source);
  const stats = JSON.parse(JSON.stringify(compactBountyStatistics(source)));
  expect(stats.payouts).toHaveLength(3);
  expect(stats.categories.curator.payoutIds).toEqual([0]);
  expect(stats.curators.bob.payoutIds).toEqual([0]);
  expect(stats.curators.carol).toEqual({
    payoutIds: [],
    totalPayoutFiatValue: "12.34",
  });
  expect(stats.beneficiaries.alice).toEqual(stats.categories.others);
  expect(
    getBountyPayoutPage(stats, stats.beneficiaries.alice.payoutIds, 1, 10),
  ).toEqual([reused, payment]);
  expect(
    getBountyPayoutPage(stats, stats.curators.bob.payoutIds, 1, 10),
  ).toEqual([fee]);
  expect(stats.categories.others.payoutIds).toEqual([1, 2]);
  expect(source).toEqual(original);
});

it("retains each group membership while reducing repeated payout data", () => {
  const children = Array.from({ length: 500 }, (_, index) => ({
    index,
    blockHeight: 10000000 + index,
    payoutFiatValue: "12235.5678923456789",
    payout: "12345678901234567890",
  }));
  const stats = {
    categories: { others: group(children) },
    beneficiaries: { alice: group(children) },
    curators: {},
  };
  const compact = compactBountyStatistics(stats);
  expect(compact.payouts).toHaveLength(500);
  expect(compact.categories.others.payoutIds).toHaveLength(500);
  expect(JSON.stringify(compact).length).toBeLessThan(
    JSON.stringify(stats).length / 2,
  );
});

it("paginates across the Asset Hub migration without comparing heights", () => {
  const stats = {
    payouts: [
      [117, 28480733, "1"],
      [118, 10476428, "2"],
      [168, 13549817, "3"],
    ],
  };
  const ids = Object.freeze([0, 1, 2]);
  expect(
    getBountyPayoutPage(stats, ids, 1, 2).map((item) => item.index),
  ).toEqual([168, 118]);
  expect(
    getBountyPayoutPage(stats, ids, 2, 2).map((item) => item.index),
  ).toEqual([117]);
  expect(getBountyPayoutPage(stats, ids, 3, 2)).toEqual([]);
});

it.each([
  null,
  {},
  { categories: { others: group([null]) }, curators: {}, beneficiaries: {} },
  {
    categories: {},
    curators: {},
    beneficiaries: { alice: group([{ index: 1 }]) },
  },
])("omits malformed optional statistics %j", (value) => {
  expect(compactBountyStatistics(value)).toBeNull();
});
