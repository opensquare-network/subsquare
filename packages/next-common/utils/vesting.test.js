import { expect, it, vi } from "vitest";
import {
  calculateVestingInfo,
  getCurrencyLockedByVesting,
} from "next-common/components/data/vesting/hooks/useAllVestingData";

vi.mock("next-common/context/papi", () => ({}));
vi.mock("next-common/hooks/ahm/useAhmLatestHeightSnapshot", () => ({}));

const schedule = (locked, perBlock = 1n, startingBlock = 0) => ({
  locked,
  perBlock,
  startingBlock,
});
const shares = (info) => info.schedules.map((item) => item.unlockable);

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
