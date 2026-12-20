import React, { createContext, useContext } from "react";
import useBlockApi from "next-common/hooks/chain/useBlockApi";
import { RelayChainApiProvider, useRelayChainApi } from ".";

const RelayChainBlockApiContext = createContext(null);

export function RelayChainBlockApiProvider({ children, blockHeightOrHash }) {
  return (
    <RelayChainApiProvider>
      <RelayChainBlockApiProviderImpl blockHeightOrHash={blockHeightOrHash}>
        {children}
      </RelayChainBlockApiProviderImpl>
    </RelayChainApiProvider>
  );
}

function RelayChainBlockApiProviderImpl({ children, blockHeightOrHash }) {
  const relayChainApi = useRelayChainApi();
  const { blockApi } = useBlockApi(relayChainApi, blockHeightOrHash);

  return (
    <RelayChainBlockApiContext.Provider value={blockApi ?? null}>
      {children}
    </RelayChainBlockApiContext.Provider>
  );
}

export function useRelayChainBlockApi() {
  return useContext(RelayChainBlockApiContext);
}
