import { measureNodeDelay } from "./measureNodeDelay";

// Give the scheduler's 15s slow-connection prompt time to offer a manual retry.
export const RPC_CONNECT_TIMEOUT = 20_000;
export const RPC_RETRY_DELAY = 30_000;
const CHECK_INTERVAL = 30_000;
export const CHECK_TIMEOUT = 10_000;

export async function withRpcTimeout(
  promise,
  signal,
  timeout = RPC_CONNECT_TIMEOUT,
) {
  let timer, cancel;
  const deadline = new Promise((_, reject) => {
    signal.throwIfAborted();
    timer = setTimeout(
      () => reject(new Error(`RPC timed out after ${timeout} ms`)),
      timeout,
    );
    cancel = () => reject(signal.reason);
    signal.addEventListener("abort", cancel, { once: true });
  });
  try {
    return await Promise.race([promise, deadline]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
  }
}

// Check the actual session. A separate socket can be healthy while this one stalls.
export function monitorRpc(ping, signal, onFailure, onDelay) {
  let timer, pending, sampledAt;

  function schedule() {
    clearTimeout(timer);
    if (!signal.aborted) timer = setTimeout(check, CHECK_INTERVAL);
  }

  function canProbe() {
    return (
      !signal.aborted &&
      !pending &&
      !document.hidden &&
      navigator.onLine !== false
    );
  }

  async function probe(source) {
    const request = withRpcTimeout(
      measureNodeDelay(ping),
      signal,
      CHECK_TIMEOUT,
    );
    pending = request;
    let delay;
    try {
      delay = await request;
    } catch (error) {
      if (signal.aborted || pending !== request) return;
      pending = null;
      if (source === "health") onFailure(error);
      return;
    }
    if (signal.aborted || pending !== request) return;
    pending = null;
    sampledAt = Date.now();
    // Keep the first health check anchored to connection time.
    if (source !== "initial") schedule();
    onDelay?.(delay);
  }

  function check() {
    if (canProbe()) void probe("health");
    else schedule();
  }

  function refresh() {
    if (!canProbe()) return;
    if (sampledAt != null && Date.now() - sampledAt < CHECK_INTERVAL) return;
    if (sampledAt != null) onDelay(undefined);
    sampledAt = undefined;
    void probe("resume");
  }

  function offline() {
    // Ignore callbacks from the previous network, including their timers.
    if (pending) schedule();
    pending = null;
    sampledAt = undefined;
    onDelay(undefined);
  }

  schedule();
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  if (!onDelay) return;
  document.addEventListener("visibilitychange", refresh, { signal });
  window.addEventListener("online", refresh, { signal });
  window.addEventListener("offline", offline, { signal });
  if (canProbe()) void probe("initial");
}
