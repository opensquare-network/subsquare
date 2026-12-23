import { useEffect, useState } from "react";
import { priceStatus } from "./profilePrices";

// Keep the inputs to valuation (including pool reserves) across price retries.
export default function usePricedValue(plan, loadPrices) {
  const [result, setResult] = useState(null);
  const current =
    result && result.plan === plan && result.loadPrices === loadPrices
      ? result
      : null;
  useEffect(() => {
    if (!plan || (current && !current.retryIds)) return;
    let cancelled = false;
    const ids = current?.retryIds ?? plan.assets.map(({ id }) => id);
    loadPrices(ids, !!current).then((quotes) => {
      if (cancelled) return;
      const prices = new Map(current?.prices);
      for (const [id, price] of quotes) prices.set(id, price);
      setResult({ plan, loadPrices, prices, value: plan.value(prices) });
    });
    return () => {
      cancelled = true;
    };
  }, [current, plan, loadPrices]);

  if (!current || current.retryIds) return { balance: null, isLoading: true };
  const status = priceStatus(plan.assets, current.prices, (retryIds) => {
    setResult((previous) =>
      previous === current ? { ...current, retryIds } : previous,
    );
  });
  return status.unpriced
    ? { balance: null, subtotal: current.value, isLoading: false, ...status }
    : { balance: current.value, isLoading: false };
}
