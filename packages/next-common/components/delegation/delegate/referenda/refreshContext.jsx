import React, { createContext, useContext, useMemo, useReducer } from "react";

const RefreshContext = createContext(null);

export function ReferendaDelegatesRefreshProvider({ children }) {
  const [revision, refresh] = useReducer((value) => value + 1, 0);
  const value = useMemo(() => ({ revision, refresh }), [revision]);

  return (
    <RefreshContext.Provider value={value}>{children}</RefreshContext.Provider>
  );
}

export function useReferendaDelegatesRefresh() {
  return useContext(RefreshContext);
}
