import { useEffect, useState } from "react";
import { acquireChainApi } from "next-common/services/chain/sharedChainApi";

const RETRY_DELAY = 30_000;

// A consumer leases a connection for the lifetime of its endpoint selection.
// Only the pool disconnects it, including an API that resolves after release.
export default function useSharedChainApi(endpoints, target) {
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    setConnection(null);
    if (!endpoints?.length) return;

    let closed = false;
    let lease;
    let retry;
    function connect() {
      lease = acquireChainApi(endpoints, target);
      lease.promise.then(
        (api) => {
          if (!closed) setConnection({ endpoints, target, api });
        },
        (error) => {
          if (closed) return;
          lease.release();
          setConnection({ endpoints, target, error });
          retry = setTimeout(connect, RETRY_DELAY);
        },
      );
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      lease.release();
    };
  }, [endpoints, target]);

  if (connection?.endpoints !== endpoints || connection?.target !== target)
    return {};
  return connection ?? {};
}
