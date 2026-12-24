import { createContext, useContext } from "react";
import useTreasuryCountdownValue from "next-common/hooks/treasury/useTreasuryCountdownValue";

export const TreasuryApprovalsContext = createContext(null);

export function TreasuryApprovalsProvider({ children }) {
  const approvalsList = useTreasuryCountdownValue("Approvals") ?? [];

  return (
    <TreasuryApprovalsContext.Provider value={{ approvalsList }}>
      {children}
    </TreasuryApprovalsContext.Provider>
  );
}

export function useTreasuryApprovals() {
  return useContext(TreasuryApprovalsContext) || {};
}
