import { useEffect, useMemo, useState } from "react";

const EMPTY_ACCOUNTS = Object.freeze([]);

function subscribe({ query, keys }, publish) {
  let disposed = false;
  let unsubscribe;
  let accounts = [];

  function handleUpdate(data) {
    if (disposed) return;
    // Partial updates can reuse slots only within this subscription.
    accounts = keys.map((_, index) => data?.[index] ?? accounts[index]);
    publish(accounts);
  }

  async function start() {
    try {
      unsubscribe = await query.multi(keys, handleUpdate);
      if (disposed) unsubscribe?.();
    } catch (error) {
      if (disposed) return;
      console.error("Failed to subscribe accounts", error);
      publish(EMPTY_ACCOUNTS);
    }
  }

  start();
  return () => {
    disposed = true;
    unsubscribe?.();
  };
}

export default function useSubscribeMultiAccounts(query, keys) {
  const subscription = useMemo(() => ({ query, keys }), [query, keys]);
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!subscription.query || !subscription.keys?.length) return;
    return subscribe(subscription, (accounts) => {
      setResult({ subscription, accounts });
    });
  }, [subscription]);

  if (!query || !keys) return;
  if (!keys.length) return EMPTY_ACCOUNTS;
  return result?.subscription === subscription ? result.accounts : undefined;
}
