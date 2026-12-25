import useRealAddress from "next-common/utils/hooks/useRealAddress";
import { useEffect, useMemo, useReducer, useState } from "react";
import { useContextApi } from "next-common/context/api";

export default function useBalanceDemocracLock() {
  const api = useContextApi();
  const address = useRealAddress();
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const source = useMemo(
    () => ({ api, address, attempt }),
    [api, address, attempt],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!source.api || !source.address) return;
    let active = true;
    let stop;
    async function start() {
      try {
        stop = await source.api.query.balances.locks(
          source.address,
          (locks) => {
            if (!active) return;
            const lock = locks.find((item) => item.id.toHuman() === "democrac");
            setResult({ source, balance: lock?.amount.toString() ?? "0" });
          },
        );
        if (!active) stop?.();
      } catch {
        if (active) setResult({ source, failed: true });
        active = false;
      }
    }
    start();
    return () => {
      active = false;
      stop?.();
    };
  }, [source]);
  return { ...(result?.source === source ? result : null), retry };
}
