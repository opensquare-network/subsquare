import { createElement } from "react";
import { useSharedCoretimeSale } from "./provider";
import useSalePolling, { SaleRefreshFailed } from "./useSalePolling";

export default function CoretimeDetailSaleSubscriber({ children }) {
  const [sale, setSale] = useSharedCoretimeSale();
  const failed = useSalePolling({ sale, onSale: setSale });
  return createElement(SaleRefreshFailed.Provider, { value: failed }, children);
}
