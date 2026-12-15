import { useEffect, useState } from "react";
import { getBlockTimeByHeight } from "../blockTime";
import useChainOrScanHeight from "next-common/hooks/height";
import { useContextApi } from "next-common/context/api";

export default function useLatestBlockTime(enabled = true) {
  const api = useContextApi();
  const blockHeight = useChainOrScanHeight();
  const [time, setTime] = useState(0);

  useEffect(() => {
    if (!enabled || !api || blockHeight == null) return;
    let cancelled = false;
    getBlockTimeByHeight(api, blockHeight).then(
      (blockTime) => {
        if (!cancelled) setTime(blockTime);
      },
      () => {
        if (!cancelled) setTime(0);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, blockHeight, enabled]);

  return enabled ? time : 0;
}
