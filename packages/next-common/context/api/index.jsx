import { useContext, useEffect, useState } from "react";
import { useChain, useChainSettings } from "next-common/context/chain";
import { currentNodeSelector } from "next-common/store/reducers/nodeSlice";
import { useDispatch, useSelector } from "react-redux";
import { getOriginApi } from "next-common/services/chain/api";
import {
  monitorRpc,
  withRpcTimeout,
} from "next-common/services/chain/rpcTimeout";
import { RpcFailoverContext, useRpcFailover } from "./rpcFailover";
import { measureNodeDelay } from "next-common/services/chain/measureNodeDelay";
import { getNodeChain } from "next-common/utils/consts/rpcChain";
import { ApiContext, RpcChainContext } from "./scope";

export { ApiContext };

export default function ApiProvider({ children }) {
  const chain = useChain();
  const settings = useChainSettings();
  const { enablePapi } = settings;
  const rpcChain = getNodeChain(chain, settings);
  const dispatch = useDispatch();
  const currentEndpoint = useSelector(currentNodeSelector);
  const failover = useRpcFailover(currentEndpoint);
  const { attempt, fail } = failover;
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    setConnection(null);
    if (!currentEndpoint) return;

    const controller = new AbortController();
    const { signal } = controller;
    function failed(error) {
      if (signal.aborted) return;
      controller.abort();
      setConnection(null);
      console.error("Polkadot.js connection failed", error);
      fail();
    }
    withRpcTimeout(getOriginApi(chain, currentEndpoint, signal), signal)
      .then((api) => {
        if (signal.aborted) return;
        setConnection({ chain, currentEndpoint, api, attempt });
        const ping = () =>
          measureNodeDelay(
            currentEndpoint,
            () => api.rpc.system.chain(),
            dispatch,
            signal,
          );
        monitorRpc(ping, signal, failed);
      })
      .catch(failed);
    return () => controller.abort();
  }, [currentEndpoint, chain, attempt, fail, dispatch]);

  const current =
    connection?.chain === chain &&
    connection?.currentEndpoint === currentEndpoint &&
    connection?.attempt === attempt;
  return (
    <RpcFailoverContext.Provider value={{ ...failover, enablePapi }}>
      <RpcChainContext.Provider value={rpcChain}>
        <ApiProviderWithApi api={current ? connection.api : null}>
          {children}
        </ApiProviderWithApi>
      </RpcChainContext.Provider>
    </RpcFailoverContext.Provider>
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
