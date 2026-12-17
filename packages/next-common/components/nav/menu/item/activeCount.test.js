import { expect, it } from "vitest";
import { getGroupActiveCount, getLeafActiveCount } from "./activeCount";

it("uses a leaf's total activeCount when its items only repeat the total", () => {
  expect(
    getLeafActiveCount({
      activeCount: 3,
      items: [{ activeCount: 3, excludeToSumActives: true }],
    }),
  ).toBe(3);
});

it("sums counted items for groups and falls back to the group total", () => {
  expect(
    getGroupActiveCount({
      activeCount: 9,
      items: [
        { activeCount: 2 },
        { activeCount: 3 },
        { activeCount: 4, excludeToSumActives: true },
      ],
    }),
  ).toBe(5);
  expect(
    getGroupActiveCount({
      activeCount: 6,
      items: [{ activeCount: 6, excludeToSumActives: true }],
    }),
  ).toBe(6);
});
