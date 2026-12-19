import { useEffect, useMemo, useState } from "react";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";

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

function getSpendPeriodSummary(height, periodBlocks, lastSpendHeight) {
  if (
    !Number.isSafeInteger(height) ||
    height <= 0 ||
    !Number.isSafeInteger(periodBlocks) ||
    periodBlocks <= 0 ||
    !Number.isSafeInteger(lastSpendHeight) ||
    lastSpendHeight < 0 ||
    lastSpendHeight > height
  ) {
    return {};
  }

  // LastSpendPeriod is a snapshot. Keep the offset across subsequent periods.
  const elapsedBlocks = (height - lastSpendHeight) % periodBlocks;
  return {
    periodBlocks,
    elapsedBlocks,
    remainingBlocks: periodBlocks - elapsedBlocks,
  };
}

export default function useSpendPeriodProgress(periodBlocks, lastSpendHeight) {
  const height = useAhmLatestHeight();
  return useMemo(
    () =>
      getSpendPeriodSummary(
        Number(height),
        Number(periodBlocks),
        lastSpendHeight === null ? 0 : Number(lastSpendHeight),
      ),
    [height, periodBlocks, lastSpendHeight],
  );
}
