import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import BigNumber from "bignumber.js";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";
import { estimateBlocksTime } from "next-common/utils";

// Only a successful read can establish a start block. A missing storage
// entry uses the genesis offset, while pending or failed reads stay unknown.
export function usePeriodValue(read) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!read) return;
    let cancelled = false;
    read().then(
      (value) => {
        if (!cancelled) setResult({ read, value: value ?? null });
      },
      () => {
        if (!cancelled) setResult(null);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [read]);
  return read && result?.read === read ? result.value : undefined;
}

function getSpendPeriodSummary(height, period, start, blockTime) {
  if (
    !Number.isSafeInteger(height) ||
    height <= 0 ||
    !Number.isSafeInteger(period) ||
    period <= 0 ||
    !Number.isSafeInteger(start) ||
    start < 0 ||
    start > height ||
    !Number.isFinite(blockTime) ||
    blockTime <= 0
  ) {
    return {};
  }

  // LastSpendPeriod is a snapshot. Keep the offset across subsequent periods.
  const elapsed = (height - start) % period;
  return {
    progress: new BigNumber(elapsed).times(100).div(period).toNumber(),
    spendPeriod: estimateBlocksTime(period - elapsed, blockTime).split(" "),
    totalPeriod: ["/", ...estimateBlocksTime(period, blockTime).split(" ")],
  };
}

export default function useSpendPeriodProgress(spendPeriod, lastSpendPeriod) {
  const height = useAhmLatestHeight();
  const blockTime = useSelector(blockTimeSelector);
  return useMemo(
    () =>
      getSpendPeriodSummary(
        Number(height),
        Number(spendPeriod),
        lastSpendPeriod === null ? 0 : Number(lastSpendPeriod),
        Number(blockTime),
      ),
    [height, spendPeriod, lastSpendPeriod, blockTime],
  );
}
