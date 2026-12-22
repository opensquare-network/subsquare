import { acquireHydrationApi } from "next-common/utils/hydration";
import { useSyncExternalStore } from "react";

const loading = { api: null, error: null };
const listeners = new Set();
let snapshot = loading;
let current;

function publish(value) {
  snapshot = value;
  listeners.forEach((notify) => notify());
}

async function connect() {
  if (current || !listeners.size) return;
  let lease;
  try {
    lease = acquireHydrationApi();
    current = lease;
    publish(loading);
    const api = await lease.promise;
    if (current === lease) publish({ api, error: null });
  } catch (error) {
    if (lease && current !== lease) return;
    lease?.release();
    current = null;
    publish({
      api: null,
      error: error || new Error("Hydration API unavailable"),
    });
  }
}

// The card and treasury readers observe the same attempt, including manual retries.
function subscribe(listener) {
  listeners.add(listener);
  if (listeners.size === 1) connect();
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    current?.release();
    current = null;
    snapshot = loading;
  };
}

export function useHydrationApiState() {
  const state = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => loading,
  );
  return { ...state, retry: connect };
}

export function useHydrationApi() {
  return useHydrationApiState().api;
}
