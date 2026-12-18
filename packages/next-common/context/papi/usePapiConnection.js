import { useEffect, useState } from "react";
import { getPapi, getPapiPallets } from "next-common/services/chain/papi";

const empty = { api: null, client: null, pallets: [] };

export default function usePapiConnection(
  endpoint,
  { withPallets = false } = {},
) {
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    setConnection(null);
    if (!endpoint) return;

    // Own the client before requesting metadata, which may never settle.
    let disposed = false;
    let client;
    function dispose() {
      if (disposed) return;
      disposed = true;
      client?.destroy();
    }

    async function connect() {
      const session = getPapi(endpoint);
      client = session.client;
      const pallets = withPallets ? await getPapiPallets(client) : [];
      if (!disposed) setConnection({ endpoint, ...session, pallets });
    }

    connect().catch((error) => {
      if (disposed) return;
      dispose();
      console.error("Failed to initialize PAPI", error);
    });
    return dispose;
  }, [endpoint, withPallets]);

  return connection && connection.endpoint === endpoint ? connection : empty;
}
