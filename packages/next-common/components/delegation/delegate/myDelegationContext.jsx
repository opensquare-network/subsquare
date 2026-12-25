import React, { createContext, useContext } from "react";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import useAddressDelegation from "./myDelegationSection/publicAnnouncement/useAddressDelegation";

const MyDelegationContext = createContext(null);

// The publish form and first-page card read the same announcement.
export function MyDelegationProvider({ children }) {
  const address = useRealAddress();
  const { value } = useAddressDelegation(address);
  return (
    <MyDelegationContext.Provider value={value}>
      {children}
    </MyDelegationContext.Provider>
  );
}

export function useMyDelegation() {
  return useContext(MyDelegationContext);
}
