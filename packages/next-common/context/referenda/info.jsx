import React, { createContext, useContext } from "react";
import useSubReferendumInfo from "next-common/hooks/referenda/useSubReferendumInfo";

// List rows (including DV influence) read their own post without subscribing.
const ReferendumInfoContext = createContext(null);

export function ReferendumInfoProvider({ children }) {
  const info = useSubReferendumInfo();
  return (
    <ReferendumInfoContext.Provider value={info}>
      {children}
    </ReferendumInfoContext.Provider>
  );
}

export function useSubscribedReferendumInfo() {
  return useContext(ReferendumInfoContext);
}
