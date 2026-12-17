import { createContext, useContext } from "react";
import useDepositSources from "next-common/hooks/deposits/useDepositSources";

const DepositSourcesContext = createContext(null);

export function DepositSourcesProvider({ address, active, children }) {
  const value = useDepositSources({ address, active });

  return (
    <DepositSourcesContext.Provider value={value}>
      {children}
    </DepositSourcesContext.Provider>
  );
}

export function useDepositSourcesContext() {
  const context = useContext(DepositSourcesContext);
  if (!context) {
    throw new Error(
      "useDepositSourcesContext must be used within DepositSourcesProvider",
    );
  }
  return context;
}

export function useDepositSourcesCount() {
  return useDepositSourcesContext().count;
}
