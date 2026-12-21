import { useEffect, useState, useCallback, useMemo } from "react";
import { useContextApi } from "next-common/context/api";
import useAhmLatestHeightSnapshot from "next-common/hooks/ahm/useAhmLatestHeightSnapshot";
import {
  getCurrencyLockedByVesting,
  calculateVestingInfo,
} from "next-common/components/data/vesting/hooks/useAllVestingData";

async function readAddressVesting({ api, address, latestHeight }) {
  const option = await api.query.vesting.vesting(address);
  if (option.isNone) return null;

  const schedules = option.unwrap();
  const locks = await api.query.balances.locks(address);
  const balance = getCurrencyLockedByVesting(locks);
  const info = calculateVestingInfo(schedules, latestHeight, balance);
  return {
    account: address,
    currentBalanceInLock: balance.toString(),
    totalVesting: info.totalVesting,
    totalLockedNow: info.totalLockedNow,
    unlockable: info.totalUnlockable,
    schedules: info.schedules,
    schedulesCount: schedules.length,
  };
}

export default function useAddressVestingData(address) {
  const api = useContextApi();
  const { latestHeight, isLoading: isHeightLoading } =
    useAhmLatestHeightSnapshot();
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = useCallback(
    async (silent = false) => {
      if (!api || !latestHeight || !address) {
        return;
      }

      if (!api.query?.vesting?.vesting) {
        return;
      }

      try {
        if (!silent) {
          setIsLoading(true);
        }

        setData(await readAddressVesting({ api, address, latestHeight }));
        if (!silent) {
          setIsLoading(false);
        }
      } catch (error) {
        console.error("Error fetching profile vesting data:", error);
        if (!silent) {
          setData(null);
          setIsLoading(false);
        }
      }
    },
    [api, latestHeight, address],
  );

  useEffect(() => {
    if (isHeightLoading) {
      return;
    }

    fetchData();
  }, [fetchData, isHeightLoading]);

  const update = useCallback(() => {
    fetchData(true);
  }, [fetchData]);

  return useMemo(
    () => ({
      data,
      isLoading,
      update,
    }),
    [data, isLoading, update],
  );
}
