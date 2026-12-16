const subscriptions = new WeakMap();
const waiting = { loading: true, result: undefined };
const empty = { loading: false, result: undefined };

export const waitingStore = {
  subscribe: () => () => {},
  getSnapshot: () => waiting,
};
export const emptyStore = { ...waitingStore, getSnapshot: () => empty };

async function startSubscription(entries, key, entry, start) {
  const isCurrent = () => entries.get(key) === entry;
  function publish(result, error) {
    if (!isCurrent()) return;
    const previous = entry.snapshot;
    if (
      !previous.loading &&
      previous.result === result &&
      previous.error === error
    ) {
      return;
    }
    entry.snapshot = { loading: false, result, error };
    entry.listeners.forEach((notify) => notify());
  }

  try {
    const stop = await start((result) => publish(result));
    // A slow RPC may return its handle after a different visit to the same key.
    if (isCurrent()) entry.stop = stop;
    else stop?.();
  } catch (error) {
    if (!isCurrent()) return;
    console.error("Failed to start subscription", error);
    publish(undefined, error);
  }
}

// Rendering (including SSR) only reads snapshots. The first committed listener
// owns the RPC, even when several components mount before its handle arrives.
export function createSubscriptionStore(api, key, start) {
  return {
    getSnapshot: () => subscriptions.get(api)?.get(key)?.snapshot ?? waiting,
    subscribe(listener) {
      let entries = subscriptions.get(api);
      if (!entries) {
        entries = new Map();
        subscriptions.set(api, entries);
      }
      let entry = entries.get(key);
      if (!entry) {
        entry = { listeners: new Set(), snapshot: waiting };
        entries.set(key, entry);
        startSubscription(entries, key, entry, start);
      }
      clearTimeout(entry.cleanup);
      entry.listeners.add(listener);

      return () => {
        entry.listeners.delete(listener);
        if (entry.listeners.size) return;
        // Allow React Strict Mode and same-turn remounts to reuse the handle.
        entry.cleanup = setTimeout(() => {
          entries.delete(key);
          entry.stop?.();
        }, 0);
      };
    },
  };
}
