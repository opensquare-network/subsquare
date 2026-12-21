import { setNodesDelay } from "next-common/store/reducers/nodeSlice";
import { CHECK_TIMEOUT, monitorRpc, withRpcTimeout } from "./rpcTimeout";

export async function measureNodeDelay(url, ping, dispatch, signal) {
  const start = Date.now();
  await ping();
  if (!signal.aborted)
    dispatch(setNodesDelay([{ url, delay: Math.max(0, Date.now() - start) }]));
}

export function monitorNodeDelay(url, ping, dispatch, signal, onFailure) {
  const measure = (request) => measureNodeDelay(url, request, dispatch, signal);
  // Only scheduled health checks can trigger failover. Do not hold up the API
  // or let a slow initial reading overwrite a later sample.
  if (!document.hidden && navigator.onLine !== false) {
    measure(() => withRpcTimeout(ping(), signal, CHECK_TIMEOUT)).catch(
      () => {},
    );
  }
  monitorRpc(() => measure(ping), signal, onFailure);
}
