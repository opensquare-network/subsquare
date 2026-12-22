import { createContext, useEffect, useState } from "react";
import { useChainSettings } from "next-common/context/chain";
import queryCoretimeCurrentSale from "next-common/services/gql/coretime/currentSale";
import queryCoretimeDetailSale from "next-common/services/gql/coretime/detailSale";

export const SaleRefreshFailed = createContext(false);

export default function useSalePolling({ sale, active = false, onSale }) {
  const { blockTime } = useChainSettings();
  const interval = parseInt(blockTime) || 12000;
  const { id, isFinal } = sale || {};
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (isFinal || (!active && id == null)) return;

    // Skip ticks while a request is pending. Ignore both outcomes after cleanup.
    let disposed = false;
    let pending = false;
    const timer = setInterval(async () => {
      if (pending) return;
      pending = true;
      try {
        const next = active
          ? await queryCoretimeCurrentSale({
              errorPolicy: "none",
              // A previous subscription may still have a current-sale read in flight.
              context: { queryDeduplication: false },
            })
          : await queryCoretimeDetailSale(id, { errorPolicy: "none" });
        if (disposed) return;

        const valid =
          Number.isInteger(next?.id) &&
          next.id >= 0 &&
          (active ? id == null || next.id >= id : next.id === id) &&
          next.info != null &&
          next.configuration != null;
        if (valid) onSale(next);
        setFailed(!valid);
      } catch {
        if (!disposed) setFailed(true);
      } finally {
        pending = false;
      }
    }, interval);

    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [active, id, isFinal, interval, onSale]);

  return failed;
}
