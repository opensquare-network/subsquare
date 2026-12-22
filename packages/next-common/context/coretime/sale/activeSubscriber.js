import useSubStorage from "next-common/hooks/common/useSubStorage";
import { createElement, useEffect, useMemo, useState } from "react";
import { useSharedCoretimeSale } from "./provider";
import useSalePolling, { SaleRefreshFailed } from "./useSalePolling";

export default function CoretimeActiveSaleSubscriber({ children }) {
  const [sale, setActiveSale] = useSharedCoretimeSale();
  const [saleData, setSaleData] = useState(null);
  const failed = useSalePolling({ sale, active: true, onSale: setSaleData });

  const { loading, result } = useSubStorage("broker", "saleInfo");
  const info = useMemo(() => !loading && result?.toJSON(), [loading, result]);
  // The broker and indexer can switch to the next sale at different times.
  const canUpdate =
    !!saleData &&
    !sale?.isFinal &&
    (sale?.id == null || saleData.id >= sale.id);
  const ready =
    canUpdate && info && info.regionBegin === saleData.info.regionBegin;

  useEffect(() => {
    if (ready) setActiveSale({ ...saleData, info });
  }, [setActiveSale, saleData, info, ready]);

  return createElement(
    SaleRefreshFailed.Provider,
    { value: failed || (canUpdate && !loading && !ready) },
    children,
  );
}
