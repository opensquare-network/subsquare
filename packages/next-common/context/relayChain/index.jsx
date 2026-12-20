import { useGlobalRelayChainApi } from "next-common/hooks/useGlobalRelayChainApi";
import React, { createContext, useContext } from "react";

const RelayChainApiContext = createContext(null);

export function RelayChainApiProvider({ children }) {
  const api = useGlobalRelayChainApi();

  return (
    <RelayChainApiContext.Provider value={api}>
      {children}
    </RelayChainApiContext.Provider>
  );
}

export function useRelayChainApi() {
  return useContext(RelayChainApiContext);
}
