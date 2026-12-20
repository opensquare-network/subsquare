import { isNil } from "lodash-es";
import React, { createContext, useContext, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { getChainApiAt } from "next-common/utils/getChainApi";
import { withRpcTimeout } from "next-common/services/chain/rpcTimeout";
import { acquireChainApi } from "./sharedChainApi";
import { useContextApi } from "next-common/context/api";
import { currentNodeSelector } from "next-common/store/reducers/nodeSlice";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import useEndpoints from "./useEndpoints";

const ConditionalApiContext = createContext(null);
const ConditionalApiErrorContext = createContext(null);
const missingBlock = new Error("Historical block is unavailable");
const missingEndpoints = new Error("No RPC endpoints configured");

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

    const controller = new AbortController();
    const { signal } = controller;
    withRpcTimeout(getChainApiAt(api, block), signal).then(
      (blockApi) => {
        if (!signal.aborted) setResult({ api, block, blockApi });
      },
      (blockError) => {
        if (!signal.aborted) setResult({ api, block, error: blockError });
      },
    );
    return () => controller.abort();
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
