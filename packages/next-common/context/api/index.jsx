import { createContext, useContext, useEffect, useState } from "react";
import { useChain } from "next-common/context/chain";
import { currentNodeSelector } from "next-common/store/reducers/nodeSlice";
import { useSelector } from "react-redux";
import { getOriginApi } from "next-common/services/chain/api";

export const ApiContext = createContext(null);

export default function ApiProvider({ children }) {
  const chain = useChain();
  const currentEndpoint = useSelector(currentNodeSelector);
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    setConnection(null);
    if (!currentEndpoint) return;

    let cancelled = false;
    getOriginApi(chain, currentEndpoint)
      .then((api) => {
        if (!cancelled) setConnection({ chain, currentEndpoint, api });
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Failed to getOriginApi", {
          chain,
          currentEndpoint,
          error,
        });
      });
    return () => {
      // Origin APIs share the endpoint's WsProvider with other consumers.
      cancelled = true;
    };
  }, [currentEndpoint, chain]);

  const current =
    connection?.chain === chain &&
    connection?.currentEndpoint === currentEndpoint;
  return (
    <ApiProviderWithApi api={current ? connection.api : null}>
      {children}
    </ApiProviderWithApi>
  );
}

export function ApiProviderWithApi({ children, api }) {
  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

/**
 * @returns {import("@polkadot/api").ApiPromise}
 */
export function useContextApi() {
  return useContext(ApiContext);
}
