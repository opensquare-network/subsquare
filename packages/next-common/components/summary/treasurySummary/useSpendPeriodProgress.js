import { useMemo } from "react";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";

// Only a successful read can establish a start block. A missing storage
// entry uses the genesis offset, while pending or failed reads stay unknown.
function normalizePeriodValue(value) {
  return value ?? null;
}

export function usePeriodValue(read) {
  const result = useAsyncQuery(read, normalizePeriodValue);
  return result?.value;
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
