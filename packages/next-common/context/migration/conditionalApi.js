import { isNil } from "lodash-es";
import { createContext, useContext, useMemo, useEffect, useState } from "react";
import { getChainApi, getChainApiAt } from "next-common/utils/getChainApi";
import { useChainSettings } from "next-common/context/chain";
import { useContextApi } from "next-common/context/api";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { useRouter } from "next/router";
import { useChain } from "next-common/context/chain";
import { isKusamaChain } from "next-common/utils/chain";

function useIsKusamaFellowship() {
  const router = useRouter();
  const chain = useChain();

  return useMemo(
    () => router.pathname.includes("/fellowship") && isKusamaChain(chain),
    [router.pathname, chain],
  );
}

function useConditionalApi(indexer) {
  const [conditionalApi, setConditionalApi] = useState(null);
  const [blockApi, setBlockApi] = useState(null);
  const [error, setError] = useState(null);
  const {
    relayChainEndpoints = [],
    endpoints = [],
    assethubMigration = {},
  } = useChainSettings();
  const isKusamaFellowship = useIsKusamaFellowship();

  const endpointUrls = useMemo(() => {
    if (isKusamaFellowship) {
      return relayChainEndpoints?.map?.((item) => item.url) || [];
    }

    const migrationBlockTime = assethubMigration?.timestamp || 0;
    if (
      !isNil(indexer) &&
      BigInt(indexer?.blockTime || 0) < BigInt(migrationBlockTime)
    ) {
      return relayChainEndpoints?.map?.((item) => item.url) || [];
    }

    return endpoints?.map?.((item) => item.url) || [];
  }, [
    assethubMigration?.timestamp,
    endpoints,
    indexer,
    isKusamaFellowship,
    relayChainEndpoints,
  ]);

  useEffect(() => {
    if (!endpointUrls || endpointUrls?.length === 0) {
      return;
    }

    setConditionalApi(null);
    setBlockApi(null);
    setError(null);
    getChainApi(endpointUrls).then(setConditionalApi).catch(setError);
  }, [endpointUrls]);

  useEffect(() => {
    if (!conditionalApi || isNil(indexer)) {
      return;
    }

    const block = indexer?.blockHash || indexer?.blockHeight;
    if (isNil(block)) {
      setBlockApi(null);
      setError(new Error("Historical block is unavailable"));
      return;
    }

    setBlockApi(null);
    setError(null);
    getChainApiAt(conditionalApi, block).then(setBlockApi).catch(setError);
  }, [conditionalApi, indexer]);

  return { api: isNil(indexer) ? conditionalApi : blockApi, error };
}

const ConditionalApiContext = createContext(null);
const ConditionalApiErrorContext = createContext(null);

function DefaultContextApiProvider({ indexer, children }) {
  const [blockApi, setBlockApi] = useState(null);
  const [error, setError] = useState(null);
  const contextApi = useContextApi();

  useEffect(() => {
    if (!contextApi || isNil(indexer)) {
      setBlockApi(null);
      setError(null);
      return;
    }

    const block = indexer?.blockHash || indexer?.blockHeight;
    if (isNil(block)) {
      setBlockApi(null);
      setError(new Error("Historical block is unavailable"));
      return;
    }

    setBlockApi(null);
    setError(null);
    getChainApiAt(contextApi, block).then(setBlockApi).catch(setError);
  }, [contextApi, indexer]);

  const api = isNil(indexer) ? contextApi : blockApi;

  return (
    <ConditionalApiErrorContext.Provider value={error}>
      <ConditionalApiContext.Provider value={api}>
        {children}
      </ConditionalApiContext.Provider>
    </ConditionalApiErrorContext.Provider>
  );
}

function ConditionalContextApiProvider({ indexer, children }) {
  const { api, error } = useConditionalApi(indexer);

  return (
    <ConditionalApiErrorContext.Provider value={error}>
      <ConditionalApiContext.Provider value={api}>
        {children}
      </ConditionalApiContext.Provider>
    </ConditionalApiErrorContext.Provider>
  );
}

export function MigrationConditionalApiProvider({ indexer, children }) {
  if (isAssetHubMigrated()) {
    return (
      <ConditionalContextApiProvider indexer={indexer}>
        {children}
      </ConditionalContextApiProvider>
    );
  }

  return (
    <DefaultContextApiProvider indexer={indexer}>
      {children}
    </DefaultContextApiProvider>
  );
}

export function useConditionalContextApi() {
  const context = useContext(ConditionalApiContext);
  return context;
}

export function useConditionalContextApiError() {
  return useContext(ConditionalApiErrorContext);
}
