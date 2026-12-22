import { useEffect, useState } from "react";

function groupProxiesByDelegator(rows) {
  const groups = new Map();
  for (const { delegator, delegatee, proxyType, delay } of rows ?? []) {
    if (!groups.has(delegator)) {
      groups.set(delegator, { delegator, items: [] });
    }
    groups.get(delegator).items.push({ delegatee, proxyType, delay });
  }
  return [...groups.values()];
}

export default function useTransformProxiesData(data, initialLoading) {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (initialLoading) return;
    setResult(groupProxiesByDelegator(data));
    setLoading(false);
  }, [data, initialLoading]);
  return { result, loading };
}
