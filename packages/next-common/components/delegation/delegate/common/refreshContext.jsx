import React, { createContext, useContext, useMemo, useReducer } from "react";
import {
  Democracy,
  Referenda,
} from "next-common/components/profile/votingHistory/common";

const RefreshContext = createContext(null);

function useRevision() {
  const [revision, refresh] = useReducer((value) => value + 1, 0);
  return useMemo(() => ({ revision, refresh }), [revision]);
}

// A pending announcement may finish after the user switches tabs.
export function DelegatesRefreshProvider({ children }) {
  const referenda = useRevision();
  const democracy = useRevision();
  const value = useMemo(
    () => ({ [Referenda]: referenda, [Democracy]: democracy }),
    [referenda, democracy],
  );
  return (
    <RefreshContext.Provider value={value}>{children}</RefreshContext.Provider>
  );
}

export function useDelegatesRefresh(tab) {
  return useContext(RefreshContext)[tab];
}
