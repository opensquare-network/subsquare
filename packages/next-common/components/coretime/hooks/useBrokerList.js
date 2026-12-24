import { useEffect, useMemo, useState } from "react";

// A new visit (including A -> B -> A) must hide the previous snapshot before
// effects run. Callers can group related subscriptions under the same attempt.
export default function useBrokerList(
  api,
  attempt,
  name,
  { field = "entries", at } = {},
) {
  const request = useMemo(
    () => ({ api, attempt, name, field, at }),
    [api, attempt, name, field, at],
  );
  const [snapshot, setSnapshot] = useState(null);

  useEffect(() => {
    const { api, name, field, at } = request;
    if (!api) {
      setSnapshot(null);
      return;
    }

    let active = true;
    let subscription;
    function fail(error) {
      if (!active) return;
      active = false;
      console.error(`Failed to watch Broker.${name}`, error);
      setSnapshot({ request, failed: true });
    }

    try {
      const storage = api.query.Broker[name];
      const options = at ? [{ at }] : [];
      const stream =
        field === "value"
          ? storage.watchValue(...options)
          : storage.watchEntries(...options);
      let previousItems;
      subscription = stream.subscribe({
        next(message) {
          if (!active) return;
          const items = message?.[field];
          if (!Array.isArray(items)) {
            fail(new Error(`Invalid ${name} ${field}`));
            return;
          }
          // PAPI reuses unchanged values and reports unchanged entry roots
          // with null deltas. Always replace changed snapshots, even on forks.
          const unchanged =
            field === "value"
              ? items === previousItems
              : message.deltas === null;
          if (at === "best" && previousItems && unchanged) {
            return;
          }
          previousItems = items;
          setSnapshot({ request, items, failed: false });
        },
        error: fail,
      });
    } catch (error) {
      fail(error);
    }

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [request]);

  return snapshot?.request === request ? snapshot : null;
}
