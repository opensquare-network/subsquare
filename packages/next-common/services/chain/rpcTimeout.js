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
export function monitorRpc(ping, signal, onFailure) {
  let timer;
  async function check() {
    if (signal.aborted) return;
    try {
      if (!document.hidden && navigator.onLine !== false) {
        await withRpcTimeout(ping(), signal, CHECK_TIMEOUT);
      }
      if (!signal.aborted) timer = setTimeout(check, CHECK_INTERVAL);
    } catch (error) {
      if (!signal.aborted) onFailure(error);
    }
  }
  timer = setTimeout(check, CHECK_INTERVAL);
  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
}
