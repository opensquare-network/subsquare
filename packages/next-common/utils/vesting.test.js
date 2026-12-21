import { expect, it } from "vitest";
import {
  calculateVestingInfo,
  getCurrencyLockedByVesting,
} from "next-common/utils/vesting";

const schedule = (locked, perBlock = 1n, startingBlock = 0) => ({
  locked,
  perBlock,
  startingBlock,
});
const shares = (info) => info.schedules.map((item) => item.unlockable);

const mixed = [schedule(10n), schedule(1000n)];
it("caps each schedule at its principal even long after its final release", () => {
  const info = calculateVestingInfo(mixed, 100, 1010n);
  expect(info.totalUnlockable).toBe("110");
  expect(shares(info)).toEqual(["10", "100"]);
  expect(info.schedules.map((s) => s.unlockableNow)).toEqual(["10", "100"]);
  expect(info.schedules.some((s) => s.isEstimated)).toBe(false);
});

it("labels proportional shares after a partial unlock only when the attribution is ambiguous", () => {
  const info = calculateVestingInfo(
    [...mixed, schedule(30n, 2n, 101)],
    100,
    985n,
  );
  expect(info.totalUnlockable).toBe("55");
  expect(shares(info)).toEqual(["5", "50", "0"]);
  expect(info.schedules.map((s) => s.isEstimated)).toEqual([true, true, false]);
  const single = calculateVestingInfo([schedule(10n)], 5, 8n);
  expect(shares(single)).toEqual(["3"]);
  expect(single.schedules[0].isEstimated).toBe(false);
  expect(
    calculateVestingInfo(mixed, 100, 900n).schedules.some((s) => s.isEstimated),
  ).toBe(false);
});

it("allocates indivisible units without losing a remainder or assigning it to a future schedule", () => {
  const rows = [schedule(9n), schedule(9n), schedule(9n), schedule(10n, 1n, 8)];
  const info = calculateVestingInfo(rows, 1, 36n);
  expect(info.totalUnlockable).toBe("2");
  expect(shares(info).reduce((sum, value) => sum + BigInt(value), 0n)).toBe(2n);
  expect(shares(info).at(-1)).toBe("0");
  expect(shares(info).every((amount) => BigInt(amount) <= 1n)).toBe(true);
});

it("preserves a mismatched account lock without assigning excess to a schedule", () => {
  const info = calculateVestingInfo(mixed, 100, 1100n);
  expect(info.totalUnlockable).toBe("200");
  expect(shares(info)).toEqual(["10", "100"]);
});

it("keeps exact big integers for the final partial block and later blocks", () => {
  const large = 2n ** 100n + 1n;
  const info = calculateVestingInfo(
    [schedule(large, large - 1n), schedule(large, 1n)],
    2,
    2n * large,
  );
  expect(info.totalUnlockable).toBe(String(large + 2n));
  expect(shares(info)).toEqual([String(large), "2"]);
});

it("reads the vesting lock from both raw and codec IDs and ignores other locks", () => {
  const id = "0x76657374696e6720";
  const other = { id: "0x6f74686572", amount: 500n };
  expect(getCurrencyLockedByVesting([other])).toBe(0n);
  expect(getCurrencyLockedByVesting([other, { id, amount: 70n }])).toBe(70n);
  expect(
    getCurrencyLockedByVesting([
      { id: new TextEncoder().encode("vesting "), amount: "42" },
    ]),
  ).toBe(42n);
});

it("normalizes PAPI and profile schedule fields to the same decimal strings", () => {
  const api = calculateVestingInfo([schedule("100", "2", 10)], 20, 90n);
  const papi = calculateVestingInfo(
    [{ locked: 100n, per_block: 2n, starting_block: 10 }],
    20,
    90n,
  );
  expect(api).toEqual(papi);
  expect(api).toMatchObject({
    totalLockedNow: "80",
    totalUnlockable: "10",
    totalVesting: "100",
    schedules: [
      {
        startingBlock: "10",
        perBlock: "2",
        locked: "100",
        lockedNow: "80",
        unlockableNow: "20",
        unlockable: "10",
      },
    ],
  });
});

it("keeps zero totals for empty schedules and no unlockable balance before the start", () => {
  expect(calculateVestingInfo([], 0, 0n)).toEqual({
    totalLockedNow: "0",
    totalVesting: "0",
    totalUnlockable: "0",
    schedules: [],
  });
  for (const height of [0, 10]) {
    expect(
      calculateVestingInfo([schedule(100n, 10n, 10)], height, 100n),
    ).toMatchObject({
      totalLockedNow: "100",
      totalUnlockable: "0",
      schedules: [{ unlockable: "0" }],
    });
  }
  expect(calculateVestingInfo([schedule(100n)], 20, 0n).totalUnlockable).toBe(
    "0",
  );
});
