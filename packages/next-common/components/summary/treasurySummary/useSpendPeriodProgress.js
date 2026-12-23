import { useEffect, useMemo, useState } from "react";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";

// Only a successful read can establish a start block. A missing storage
// entry uses the genesis offset, while pending or failed reads stay unknown.
export function usePeriodValue(read) {
  const request = useMemo(() => (read ? { read } : null), [read]);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!request) return;

    const controller = new AbortController();
    const { signal } = controller;
    let value;
    try {
      value = request.read(signal);
    } catch {
      if (!signal.aborted) setResult(null);
      return () => controller.abort();
    }

    Promise.resolve(value).then(
      (value) => {
        if (!signal.aborted) setResult({ request, value: value ?? null });
      },
      () => {
        if (!signal.aborted) setResult(null);
      },
    );
    return () => controller.abort();
  }, [request]);
  return request && result?.request === request ? result.value : undefined;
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
