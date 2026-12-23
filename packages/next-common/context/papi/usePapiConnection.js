import { useEffect, useMemo, useReducer, useState } from "react";
import { getPapi, getPapiPallets } from "next-common/services/chain/papi";
import {
  monitorRpc,
  withRpcTimeout,
} from "next-common/services/chain/rpcTimeout";

const empty = { api: null, client: null, pallets: [] };

export default function usePapiConnection(
  endpoint,
  { withPallets = false, onFailure } = {},
) {
  const [connection, setConnection] = useState(null);
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const request = useMemo(
    () => (endpoint ? { endpoint, withPallets, attempt, onFailure } : null),
    [endpoint, withPallets, attempt, onFailure],
  );

  useEffect(() => {
    setConnection(null);
    if (!request) return;

    // Own the client before requesting metadata, which may never settle.
    const controller = new AbortController();
    const { signal } = controller;
    let client;
    function dispose() {
      if (signal.aborted) return;
      controller.abort();
      client?.destroy();
    }

    async function connect() {
      const session = getPapi(request.endpoint);
      client = session.client;
      const pallets = request.withPallets
        ? await withRpcTimeout(getPapiPallets(client, signal), signal)
        : [];
      if (signal.aborted) return;
      setConnection({ request, session: { ...session, pallets } });
      if (request.onFailure) {
        monitorRpc(() => client._request("system_chain", []), signal, failed);
      }
    }

    function failed(error) {
      if (signal.aborted) return;
      dispose();
      setConnection({
        request,
        error: error ?? new Error("PAPI initialization failed"),
      });
      console.error("PAPI connection failed", error);
      request.onFailure?.();
    }
    connect().catch(failed);
    return dispose;
  }, [request]);

  const current = connection?.request === request ? connection : null;
  if (current?.session) return { ...current.session, status: "ready" };
  return {
    ...empty,
    status: current?.error ? "error" : "connecting",
    error: current?.error,
    retry,
  };
}
