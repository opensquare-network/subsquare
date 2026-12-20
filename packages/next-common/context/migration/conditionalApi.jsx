import { isNil } from "lodash-es";
import React, { createContext, useContext } from "react";
import useScopedChainApi from "next-common/hooks/chain/useScopedChainApi";
import useBlockApi from "next-common/hooks/chain/useBlockApi";
import { useContextApi } from "next-common/context/api";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { useEndpointSelection } from "./useEndpoints";

const ConditionalApiContext = createContext(null);
const ConditionalApiErrorContext = createContext(null);
const missingBlock = new Error("Historical block is unavailable");

function BlockApiProvider({
  api,
  error,
  indexer,
  requireHistorical,
  children,
}) {
  const reference = indexer?.blockHash || indexer?.blockHeight;
  const block = reference === "" ? null : reference;
  const { blockApi, error: blockError } = useBlockApi(api, block);
  const historical = requireHistorical || !isNil(indexer);
  const unavailable = historical && isNil(block);
  const selectedApi = unavailable ? null : blockApi;
  const selectedError = unavailable ? missingBlock : error || blockError;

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
  const { target, endpoints } = useEndpointSelection(props.indexer);
  const { api, error } = useScopedChainApi(target, endpoints);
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
