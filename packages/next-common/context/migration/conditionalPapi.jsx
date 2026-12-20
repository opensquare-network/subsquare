import { createContext, useContext, useMemo } from "react";
import { useContextPapi } from "next-common/context/papi";
import usePapiConnection from "next-common/context/papi/usePapiConnection";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import { useEndpointSelection } from "./useEndpoints";

const ConditionalPapiContext = createContext(null);

export function MigrationConditionalPapiProvider({ indexer, children }) {
  const parent = useContextPapi();
  const { endpoints, isRelay } = useEndpointSelection(indexer);
  const migrated = isAssetHubMigrated();
  const canReuseParent =
    migrated &&
    !!parent.endpoint &&
    endpoints?.some((item) => item?.url === parent.endpoint);
  // PAPI's WebSocket provider rotates through this chain's candidates on timeout.
  const candidates = useMemo(() => {
    const urls = endpoints?.map(({ url }) => url).filter(Boolean) ?? [];
    return urls.length > 1 ? urls : urls[0];
  }, [endpoints]);
  const owned = usePapiConnection(
    migrated && !canReuseParent ? candidates : null,
  );
  const { api, client } = migrated
    ? canReuseParent
      ? { api: parent.api, client: parent.client }
      : owned
    : parent;
  const blockHash = indexer?.blockHash;
  const historical = indexer != null;
  const value = useMemo(
    () => ({
      api: api && historical ? new BlockPapi(api, blockHash) : api,
      client,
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
