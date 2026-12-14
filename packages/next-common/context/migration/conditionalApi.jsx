import { isNil } from "lodash-es";
import React, { createContext, useContext, useEffect, useState } from "react";
import { getChainApi, getChainApiAt } from "next-common/utils/getChainApi";
import { useChain, useChainSettings } from "next-common/context/chain";
import { useContextApi } from "next-common/context/api";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { useRouter } from "next/router";
import { isKusamaChain } from "next-common/utils/chain";

const ConditionalApiContext = createContext(null);
const ConditionalApiErrorContext = createContext(null);
const missingBlock = new Error("Historical block is unavailable");
const missingEndpoints = new Error("No RPC endpoints configured");

function useEndpoints(indexer) {
  const { relayChainEndpoints, endpoints, assethubMigration } =
    useChainSettings();
  const { pathname } = useRouter();
  const chain = useChain();
  const isKusamaFellowship =
    pathname.includes("/fellowship") && isKusamaChain(chain);
  const beforeMigration =
    !isNil(indexer) &&
    BigInt(indexer.blockTime || 0) < BigInt(assethubMigration?.timestamp || 0);

  return isKusamaFellowship || beforeMigration
    ? relayChainEndpoints
    : endpoints;
}

function useMigratedApi(indexer) {
  const endpoints = useEndpoints(indexer);
  const [connection, setConnection] = useState(null);

  useEffect(() => {
    setConnection(null);
    if (!endpoints?.length) return;

    let cancelled = false;
    let connectedApi;
    getChainApi(endpoints.map((item) => item.url)).then(
      (api) => {
        if (cancelled) {
          api.disconnect();
          return;
        }
        connectedApi = api;
        setConnection({ endpoints, api });
      },
      (error) => {
        if (!cancelled) setConnection({ endpoints, error });
      },
    );

    return () => {
      cancelled = true;
      connectedApi?.disconnect();
    };
  }, [endpoints]);

  if (!endpoints?.length) return { error: missingEndpoints };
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
