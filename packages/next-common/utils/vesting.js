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

export function calculateVestingInfo(
  schedules,
  currentHeight,
  balancesLockedByVesting,
) {
  const nowHeightBigInt = BigInt(currentHeight);
  const balancesLockedBigInt = BigInt(balancesLockedByVesting || 0);

  let totalLockedNow = 0n;
  let totalMatureNow = 0n;
  let totalVesting = 0n;

  const schedulesWithDetails = schedules.map((schedule) => {
    const { startingBlock, perBlock, locked } = getScheduleValues(schedule);

    const vestedBlockCount = positiveOr0(nowHeightBigInt - startingBlock);
    const unlockableNow = vestedBlockCount * perBlock;
    const lockedNow = locked > unlockableNow ? locked - unlockableNow : 0n;

    totalLockedNow += lockedNow;
    totalMatureNow += unlockableNow;
    totalVesting += locked;

    return {
      startingBlock: startingBlock.toString(),
      perBlock: perBlock.toString(),
      locked: locked.toString(),
      lockedNow: lockedNow.toString(),
      unlockableNow: unlockableNow.toString(),
    };
  });

  const totalUnlockable =
    balancesLockedBigInt > totalLockedNow
      ? balancesLockedBigInt - totalLockedNow
      : 0n;

  const schedulesWithUnlockable = schedulesWithDetails.map((schedule) => {
    const unlockableNow = BigInt(schedule.unlockableNow);

    let unlockable = 0n;
    if (totalMatureNow > 0n && unlockableNow > 0n) {
      unlockable = (totalUnlockable * unlockableNow) / totalMatureNow;
    }

    return {
      ...schedule,
      unlockable: unlockable.toString(),
    };
  });

  return {
    totalLockedNow: totalLockedNow.toString(),
    totalUnlockable: totalUnlockable.toString(),
    totalVesting: totalVesting.toString(),
    schedules: schedulesWithUnlockable,
  };
}
