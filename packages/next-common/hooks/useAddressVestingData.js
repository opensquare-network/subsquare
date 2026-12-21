import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useContextApi } from "next-common/context/api";
import useAhmLatestHeightSnapshot from "next-common/hooks/ahm/useAhmLatestHeightSnapshot";
import {
  getCurrencyLockedByVesting,
  calculateVestingInfo,
} from "next-common/components/data/vesting/hooks/useAllVestingData";

async function readAddressVesting({ api, address, latestHeight }, signal) {
  const option = await api.query.vesting.vesting(address);
  if (signal.aborted || option.isNone) return null;

  const schedules = option.unwrap();
  const locks = await api.query.balances.locks(address);
  if (signal.aborted) return null;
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
  const visit = useMemo(() => {
    if (
      !api?.query?.vesting?.vesting ||
      !address ||
      isHeightLoading ||
      latestHeight == null
    )
      return null;
    return { api, address, latestHeight };
  }, [api, address, latestHeight, isHeightLoading]);
  const [result, setResult] = useState(null);
  const active = useRef(null);

  useEffect(() => {
    if (!visit) return;
    let controller;
    async function refresh() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const data = await readAddressVesting(visit, signal);
        if (!signal.aborted) setResult({ visit, data });
      } catch (error) {
        if (signal.aborted) return;
        console.error("Error fetching profile vesting data:", error);
        setResult((previous) =>
          previous?.visit === visit ? previous : { visit, data: null },
        );
      }
    }
    active.current = { visit, refresh };
    refresh();
    return () => {
      active.current = null;
      controller.abort();
    };
  }, [visit]);

  // A transaction may enter a block after the user has left this profile.
  const update = useCallback(() => {
    if (active.current?.visit === visit) active.current.refresh();
  }, [visit]);

  const isLoading = result?.visit !== visit;
  const data = isLoading ? null : result.data;

  return useMemo(
    () => ({
      data,
      isLoading,
      update,
    }),
    [data, isLoading, update],
  );
}
