import { u8aToString, u8aToU8a } from "@polkadot/util";

function positiveOr0(v = 0n) {
  return v > 0n ? v : 0n;
}

// PAPI decodes storage values into raw types (hex string lock id, snake_case
// schedule fields), while @polkadot/api returns codec objects (U8aFixed lock
// id, camelCase schedule fields). Normalize both data shapes here.
function lockIdToString(lockId) {
  if (!lockId) {
    return "";
  }

  return u8aToString(u8aToU8a(lockId)).trim();
}

function getScheduleValues(schedule) {
  return {
    startingBlock: BigInt(schedule.starting_block ?? schedule.startingBlock),
    perBlock: BigInt(schedule.per_block ?? schedule.perBlock),
    locked: BigInt(schedule.locked),
  };
}

export function getCurrencyLockedByVesting(locks) {
  const vestingLock = locks.find(
    (item) => lockIdToString(item.id) === "vesting",
  );
  if (!vestingLock) {
    return 0n;
  }

  return BigInt(vestingLock.amount);
}

function atHeight(schedule, height) {
  const { startingBlock, perBlock, locked } = getScheduleValues(schedule);
  const elapsed = positiveOr0(height - startingBlock);
  const lockedNow = positiveOr0(locked - elapsed * perBlock);
  return {
    startingBlock,
    perBlock,
    locked,
    lockedNow,
    matured: locked - lockedNow,
  };
}

function allocateUnlockable(rows, totalMatured, totalUnlockable) {
  // The chain stores a single account lock. After a partial release we can
  // only estimate the share of each schedule with a positive matured amount.
  const estimate =
    totalUnlockable > 0n &&
    totalUnlockable < totalMatured &&
    rows.filter((row) => row.matured > 0n).length > 1;
  const available =
    totalUnlockable < totalMatured ? totalUnlockable : totalMatured;
  let remainder = 0n;
  return rows.map(({ startingBlock, perBlock, locked, lockedNow, matured }) => {
    // Carry fractional units forward so the shares add up even for tiny balances.
    let unlockable = 0n;
    if (totalMatured > 0n) {
      const numerator = available * matured + remainder;
      unlockable = numerator / totalMatured;
      remainder = numerator % totalMatured;
    }
    return {
      startingBlock: startingBlock.toString(),
      perBlock: perBlock.toString(),
      locked: locked.toString(),
      lockedNow: lockedNow.toString(),
      unlockableNow: matured.toString(),
      unlockable: unlockable.toString(),
      isEstimated: estimate && matured > 0n,
    };
  });
}

export function calculateVestingInfo(
  schedules,
  currentHeight,
  balancesLockedByVesting,
) {
  const nowHeightBigInt = BigInt(currentHeight);
  const balancesLockedBigInt = BigInt(balancesLockedByVesting || 0);

  const rows = schedules.map((schedule) => atHeight(schedule, nowHeightBigInt));
  const totalVesting = rows.reduce((sum, row) => sum + row.locked, 0n);
  const totalLockedNow = rows.reduce((sum, row) => sum + row.lockedNow, 0n);
  const totalMatured = totalVesting - totalLockedNow;
  const totalUnlockable = positiveOr0(balancesLockedBigInt - totalLockedNow);

  return {
    totalLockedNow: totalLockedNow.toString(),
    totalUnlockable: totalUnlockable.toString(),
    totalVesting: totalVesting.toString(),
    schedules: allocateUnlockable(rows, totalMatured, totalUnlockable),
  };
}
