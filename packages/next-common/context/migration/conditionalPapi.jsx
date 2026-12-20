import { createContext, useContext, useMemo } from "react";
import useScopedPapi from "next-common/hooks/chain/useScopedPapi";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import { useEndpointSelection } from "./useEndpoints";

const ConditionalPapiContext = createContext(null);

function blockView(api, blockHash, historical) {
  if (!historical) return api;
  if (!api || !blockHash) return null;
  return new BlockPapi(api, blockHash);
}

export function MigrationConditionalPapiProvider({ indexer, children }) {
  const selection = useEndpointSelection(indexer);
  const { isRelay } = selection;
  const migrated = isAssetHubMigrated();
  const { api, client } = useScopedPapi(migrated ? selection : null);
  const blockHash = indexer?.blockHash;
  const historical = indexer != null;
  const value = useMemo(
    () => ({
      api: blockView(api, blockHash, historical),
      client,
      blockHash,
      isMigratedHub: migrated && !isRelay,
    }),
    [api, client, historical, blockHash, migrated, isRelay],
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
