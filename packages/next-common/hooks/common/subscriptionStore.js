const subscriptions = new WeakMap();
const waiting = { loading: true, result: undefined };
const empty = { loading: false, result: undefined };

export const waitingStore = {
  subscribe: () => () => {},
  getSnapshot: () => waiting,
};
export const emptyStore = { ...waitingStore, getSnapshot: () => empty };

async function unsubscribe(stop) {
  try {
    await stop?.();
  } catch (error) {
    console.error("Failed to unsubscribe", error);
  }
}

function setSnapshot(entry, snapshot) {
  entry.snapshot = snapshot;
  entry.listeners.forEach((notify) => notify());
}

async function startSubscription(entry, start) {
  const attempt = {};
  entry.attempt = attempt;
  function publish(result) {
    if (entry.attempt !== attempt) return;
    const previous = entry.snapshot;
    if (!previous.loading && previous.result === result) return;
    setSnapshot(entry, { loading: false, result, error: undefined });
  }

  try {
    const stop = await start(publish);
    // A slow RPC may return its handle after a different visit to the same key.
    if (entry.attempt === attempt) attempt.stop = stop;
    else unsubscribe(stop);
  } catch (error) {
    if (entry.attempt !== attempt) return;
    // A rejected RPC can still invoke the callback it received.
    entry.attempt = null;
    console.error("Failed to start subscription", error);
    setSnapshot(entry, { loading: false, result: undefined, error });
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
        startSubscription(entry, start);
      }
      clearTimeout(entry.cleanup);
      const notify = () => listener();
      entry.listeners.add(notify);

      return () => {
        if (!entry.listeners.delete(notify) || entry.listeners.size) return;
        // Allow React Strict Mode and same-turn remounts to reuse the handle.
        entry.cleanup = setTimeout(() => {
          entries.delete(key);
          const attempt = entry.attempt;
          entry.attempt = null;
          unsubscribe(attempt?.stop);
        }, 0);
      };
    },
  };
}
