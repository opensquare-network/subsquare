import { useEffect, useState } from "react";
import { RPC_RETRY_DELAY } from "next-common/services/chain/rpcTimeout";

// A consumer leases a connection for the lifetime of its endpoint selection.
// Only the pool disconnects it, including an API that resolves after release.
export default function useSharedConnection(acquire, target, endpoints) {
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    setConnection(null);
    if (!endpoints?.length) return;

    let closed = false;
    let lease;
    let retry;
    function connect() {
      lease = acquire(endpoints, target);
      lease.promise.then(
        (value) => {
          if (!closed) setConnection({ endpoints, target, value });
        },
        (error) => {
          if (closed) return;
          lease.release();
          setConnection({ endpoints, target, error });
          retry = setTimeout(connect, RPC_RETRY_DELAY);
        },
      );
    }
    connect();
    return () => {
      closed = true;
      clearTimeout(retry);
      lease.release();
    };
  }, [acquire, endpoints, target]);

  if (connection?.endpoints !== endpoints || connection?.target !== target)
    return {};
  return connection ?? {};
}
