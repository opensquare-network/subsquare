import { isNil } from "lodash-es";
import React, { createContext, useContext, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { getChainApi, getChainApiAt } from "next-common/utils/getChainApi";
import { useContextApi } from "next-common/context/api";
import { currentNodeSelector } from "next-common/store/reducers/nodeSlice";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import useEndpoints from "./useEndpoints";

const ConditionalApiContext = createContext(null);
const ConditionalApiErrorContext = createContext(null);
const missingBlock = new Error("Historical block is unavailable");
const missingEndpoints = new Error("No RPC endpoints configured");
const sharedConnections = new Map();

function acquireChainApi(endpoints) {
  const urls = endpoints.map((item) => item.url);
  const key = JSON.stringify(urls);
  let entry = sharedConnections.get(key);
  if (!entry) {
    const connection = {
      consumers: 0,
      disposed: false,
      api: null,
    };
    connection.promise = getChainApi(urls);
    connection.promise.then(
      (api) => {
        if (connection.disposed) {
          api?.disconnect?.();
        } else {
          connection.api = api;
        }
      },
      () => {
        if (sharedConnections.get(key) === connection) {
          sharedConnections.delete(key);
        }
      },
    );
    sharedConnections.set(key, connection);
    entry = connection;
  }

  entry.consumers += 1;
  let released = false;
  function release() {
    if (released) return;
    released = true;
    entry.consumers -= 1;
    if (entry.consumers > 0) return;
    entry.disposed = true;
    if (sharedConnections.get(key) === entry) {
      sharedConnections.delete(key);
    }
    if (entry.api) {
      entry.api.disconnect?.();
      entry.api = null;
    }
  }
  return { promise: entry.promise, release };
}

function useMigratedApi(indexer) {
  const endpoints = useEndpoints(indexer);
  const contextApi = useContextApi();
  const currentEndpoint = useSelector(currentNodeSelector);
  const canReuseContextApi =
    !!currentEndpoint &&
    endpoints?.some((item) => item?.url === currentEndpoint);
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    setConnection(null);
    if (!endpoints?.length || canReuseContextApi) return;

    let cancelled = false;
    const shared = acquireChainApi(endpoints);
    shared.promise.then(
      (api) => {
        if (!cancelled) setConnection({ endpoints, api });
      },
      (error) => {
        if (!cancelled) setConnection({ endpoints, error });
      },
    );
    return () => {
      cancelled = true;
      shared.release();
    };
  }, [endpoints, canReuseContextApi]);

  if (!endpoints?.length) return { error: missingEndpoints };
  if (canReuseContextApi) return { endpoints, api: contextApi };
  return connection?.endpoints === endpoints ? connection : {};
}

function BlockApiProvider({
  api,
  error,
  indexer,
  requireHistorical,
  children,
}) {
  const reference = indexer?.blockHash || indexer?.blockHeight;
  const block = reference === "" ? null : reference;
  const [result, setResult] = useState(null);

  useEffect(() => {
    setResult(null);
    if (!api || isNil(block)) return;

    let cancelled = false;
    getChainApiAt(api, block).then(
      (blockApi) => {
        if (!cancelled) setResult({ api, block, blockApi });
      },
      (blockError) => {
        if (!cancelled) setResult({ api, block, error: blockError });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, block]);

  // Never expose the previous chain or block while the next lookup is pending.
  const current =
    result?.api === api && result?.block === block ? result : null;
  const historical = requireHistorical || !isNil(indexer);
  const selectedApi = historical ? current?.blockApi : api;
  const selectedError =
    historical && isNil(block) ? missingBlock : error || current?.error;

  return (
    <ConditionalApiErrorContext.Provider value={selectedError ?? null}>
      <ConditionalApiContext.Provider value={selectedApi ?? null}>
        {children}
      </ConditionalApiContext.Provider>
    </ConditionalApiErrorContext.Provider>
  );
}

function DefaultContextApiProvider(props) {
  const api = useContextApi();
  return <BlockApiProvider {...props} api={api} />;
}

function ConditionalContextApiProvider(props) {
  const { api, error } = useMigratedApi(props.indexer);
  return <BlockApiProvider {...props} api={api} error={error} />;
}

export function MigrationConditionalApiProvider(props) {
  return isAssetHubMigrated() ? (
    <ConditionalContextApiProvider {...props} />
  ) : (
    <DefaultContextApiProvider {...props} />
  );
}

export function useConditionalContextApi() {
  return useContext(ConditionalApiContext);
}

export function useConditionalContextApiError() {
  return useContext(ConditionalApiErrorContext);
}
