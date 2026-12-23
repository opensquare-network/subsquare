import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { currentNodeSelector } from "next-common/store/reducers/nodeSlice";
import { useSelector } from "react-redux";
import usePapiConnection from "./usePapiConnection";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import { RpcFailoverContext } from "../api/rpcFailover";
import { RpcChainContext } from "../api/scope";

const PapiContext = createContext(null);

export function PapiProvider({ children, blockHash = null, pathname }) {
  const currentEndpoint = useSelector(currentNodeSelector);
  const rpcChain = useContext(RpcChainContext);
  const failover = useContext(RpcFailoverContext);
  const {
    api: rawApi,
    client,
    pallets,
    status: connectionStatus,
    error: connectionError,
    retry,
  } = usePapiConnection(currentEndpoint, {
    withPallets: true,
    onFailure: failover?.enablePapi ? failover.fail : undefined,
  });
  const retryConnection = failover?.exhausted ? failover.retry : retry;

  // A failed global session should not leave the next page waiting forever.
  const previousPath = useRef(pathname);
  useEffect(() => {
    const changed = previousPath.current !== pathname;
    previousPath.current = pathname;
    if (changed && connectionError) retryConnection();
  }, [pathname, connectionError, retryConnection]);

  const api = useMemo(() => {
    if (!rawApi) return null;
    if (!blockHash) return rawApi;
    return new BlockPapi(rawApi, blockHash);
  }, [rawApi, blockHash]);

  return (
    <PapiContext.Provider
      value={{
        api,
        client,
        pallets,
        blockHash,
        endpoint: currentEndpoint,
        rpcChain,
        connectionStatus,
        connectionError,
        retryConnection,
      }}
    >
      {children}
    </PapiContext.Provider>
  );
}

export function useContextPapiApi() {
  const context = useContext(PapiContext);
  return context?.api;
}

export function useContextPapi() {
  const context = useContext(PapiContext);

  const checkPallet = useCallback(
    (palletName, storageName) => {
      if (!palletName) {
        return false;
      }

      const pallet = context?.pallets?.find((item) => item.name === palletName);

      if (!pallet) {
        return false;
      }

      if (!storageName) {
        return true;
      }

      return !!pallet?.storage?.items?.some(
        (item) => item.name === storageName,
      );
    },
    [context?.pallets],
  );

  return {
    api: context?.api,
    client: context?.client,
    blockHash: context?.blockHash,
    endpoint: context?.endpoint,
    rpcChain: context?.rpcChain,
    connectionStatus: context?.connectionStatus,
    connectionError: context?.connectionError,
    retryConnection: context?.retryConnection,
    checkPallet,
  };
}

export default PapiContext;
