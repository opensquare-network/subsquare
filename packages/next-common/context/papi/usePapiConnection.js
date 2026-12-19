import { useEffect, useMemo, useReducer, useState } from "react";
import { getPapi, getPapiPallets } from "next-common/services/chain/papi";

const empty = { api: null, client: null, pallets: [] };

export default function usePapiConnection(
  endpoint,
  { withPallets = false } = {},
) {
  const [connection, setConnection] = useState(null);
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const request = useMemo(
    () => (endpoint ? { endpoint, withPallets, attempt } : null),
    [endpoint, withPallets, attempt],
  );

  useEffect(() => {
    setConnection(null);
    if (!request) return;

    // Own the client before requesting metadata, which may never settle.
    let disposed = false;
    let client;
    function dispose() {
      if (disposed) return;
      disposed = true;
      client?.destroy();
    }

    async function connect() {
      const session = getPapi(request.endpoint);
      client = session.client;
      const pallets = request.withPallets ? await getPapiPallets(client) : [];
      if (!disposed)
        setConnection({ request, session: { ...session, pallets } });
    }

    connect().catch((error) => {
      if (disposed) return;
      dispose();
      setConnection({
        request,
        error: error ?? new Error("PAPI initialization failed"),
      });
      console.error("Failed to initialize PAPI", error);
    });
    return dispose;
  }, [request]);

  if (!request) return empty;
  const current = connection?.request === request ? connection : null;
  return current?.session ?? { ...empty, error: current?.error, retry };
}
