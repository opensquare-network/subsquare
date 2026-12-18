import { useEffect, useState, useCallback, useMemo } from "react";
import { useContextPapiApi } from "next-common/context/papi";
import useAhmLatestHeightSnapshot from "next-common/hooks/ahm/useAhmLatestHeightSnapshot";
import { u8aToString, u8aToU8a } from "@polkadot/util";
import { isNil } from "lodash-es";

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

function processVestingEntries(entries) {
  return entries.map((entry) => {
    const args = entry.args ?? entry.keyArgs;
    const account = args?.[0];
    const schedules = entry.value;
    return { account, schedules };
  });
}

export default function useAllVestingData() {
  const api = useContextPapiApi();
  const { latestHeight, isLoading: isHeightLoading } =
    useAhmLatestHeightSnapshot();
  const source = useMemo(() => {
    if (!api || isHeightLoading || latestHeight == null) {
      return null;
    }
    return { api, latestHeight };
  }, [api, latestHeight, isHeightLoading]);
  const [snapshot, setSnapshot] = useState(null);
  const data = snapshot?.source === source ? snapshot.data : null;
  const isLoading = data === null;
  const [sortField, setSortField] = useState("unlockable");
  const [sortDirection, setSortDirection] = useState("desc");

  useEffect(() => {
    setSnapshot(null);
    if (!source) {
      return;
    }

    const { api, latestHeight } = source;
    let disposed = false;
    let generation = 0;
    const unsub = api.query.Vesting.Vesting.watchEntries().subscribe(
      async ({ entries, deltas }) => {
        if (disposed || isNil(deltas)) {
          return;
        }

        // Even an empty update supersedes any pending lock lookup.
        const request = ++generation;
        const isCurrent = () => !disposed && request === generation;
        const accountsData = processVestingEntries(entries ?? []);

        try {
          if (accountsData.length > 0) {
            const locksMulti = await api.query.Balances.Locks.getValues(
              accountsData.map(({ account }) => [account]),
            );
            if (!isCurrent()) {
              return;
            }

            const accountsMap = new Map();
            accountsData.forEach((item, index) => {
              const locks = locksMulti[index];
              const balancesLockedByVesting = getCurrencyLockedByVesting(locks);

              const vestingInfo = calculateVestingInfo(
                item.schedules,
                latestHeight,
                balancesLockedByVesting,
              );

              accountsMap.set(item.account, {
                account: item.account,
                currentBalanceInLock: balancesLockedByVesting.toString(),
                totalVesting: vestingInfo.totalVesting,
                totalLockedNow: vestingInfo.totalLockedNow,
                unlockable: vestingInfo.totalUnlockable,
                schedules: vestingInfo.schedules,
                schedulesCount: item.schedules.length,
              });
            });

            setSnapshot({ source, data: Array.from(accountsMap.values()) });
          } else {
            setSnapshot({ source, data: [] });
          }
        } catch (error) {
          if (!isCurrent()) {
            return;
          }
          console.error("Error processing vesting data:", error);
          setSnapshot({ source, data: [] });
        }
      },
    );

    return () => {
      disposed = true;
      unsub?.unsubscribe?.();
    };
  }, [source]);

  const sortedData = useMemo(() => {
    if (!data || data.length === 0) {
      return data ?? [];
    }

    const sorted = [...data].sort((a, b) => {
      let aValue, bValue;

      if (sortField === "unlockable") {
        aValue = BigInt(a.unlockable);
        bValue = BigInt(b.unlockable);
      } else if (sortField === "currentBalanceInLock") {
        aValue = BigInt(a.currentBalanceInLock);
        bValue = BigInt(b.currentBalanceInLock);
      } else {
        return 0;
      }

      const diff =
        sortDirection === "asc"
          ? Number(aValue - bValue)
          : Number(bValue - aValue);

      return diff;
    });

    return sorted;
  }, [data, sortField, sortDirection]);

  const handleSort = useCallback(
    (field) => {
      if (sortField === field) {
        setSortDirection(sortDirection === "asc" ? "desc" : "asc");
      } else {
        setSortField(field);
        setSortDirection("desc");
      }
    },
    [sortField, sortDirection],
  );

  return useMemo(
    () => ({
      data: sortedData,
      isLoading,
      sortField,
      sortDirection,
      onSort: handleSort,
    }),
    [sortedData, isLoading, sortField, sortDirection, handleSort],
  );
}
