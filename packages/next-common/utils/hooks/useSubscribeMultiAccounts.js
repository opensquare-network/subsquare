import { useEffect, useMemo, useReducer, useState } from "react";

const EMPTY_ACCOUNTS = Object.freeze([]);

function subscribe({ query, keys }, publish) {
  let disposed = false;
  let unsubscribe;
  let accounts = [];

  function handleUpdate(data) {
    if (disposed) return;
    // Partial updates can reuse slots only within this subscription.
    accounts = keys.map((_, index) => data?.[index] ?? accounts[index]);
    publish({ accounts });
  }

  async function start() {
    try {
      unsubscribe = await query.multi(keys, handleUpdate);
      if (disposed) unsubscribe?.();
    } catch {
      if (disposed) return;
      disposed = true;
      publish({ failed: true });
    }
  }

  start();
  return () => {
    disposed = true;
    unsubscribe?.();
  };
}

export default function useSubscribeMultiAccounts(query, keys, api) {
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const subscription = useMemo(
    () => ({ query, keys, api, attempt }),
    [query, keys, api, attempt],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!subscription.query || !subscription.keys?.length) return;
    return subscribe(subscription, (update) =>
      setResult({ subscription, ...update }),
    );
  }, [subscription]);

  const current = result?.subscription === subscription ? result : null;
  return {
    accounts: keys?.length === 0 ? EMPTY_ACCOUNTS : current?.accounts,
    failed: !!current?.failed || (!!api && !!keys?.length && !query),
    retry,
  };
}
