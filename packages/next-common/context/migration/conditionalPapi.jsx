import { createContext, useContext, useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import usePapiConnection from "next-common/context/papi/usePapiConnection";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import useEndpoints from "./useEndpoints";

const ConditionalPapiContext = createContext(null);

export function MigrationConditionalPapiProvider({ indexer, children }) {
  const parent = useContextPapi();
  const endpoints = useEndpoints(indexer);
  const migrated = isAssetHubMigrated();
  const owned = usePapiConnection(migrated ? endpoints?.[0]?.url : null);
  const { api, client } = migrated ? owned : parent;
  const blockHash = indexer?.blockHash;
  const historical = indexer != null;
  const value = useMemo(
    () => ({
      api: api && historical ? new BlockPapi(api, blockHash) : api,
      client,
    }),
    [api, client, historical, blockHash],
  );

  return (
    <ConditionalPapiContext.Provider value={value}>
      {children}
    </ConditionalPapiContext.Provider>
  );
}

export function useConditionalContextPapi() {
  return useContext(ConditionalPapiContext);
}
