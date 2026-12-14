import { upperFirst } from "lodash-es";
import React, { createContext, useContext } from "react";
import {
  treasuryProposalBaseUrl,
  communityTreasuryProposalBaseUrl,
} from "next-common/utils/postBaseUrl";

const TreasuryContext = createContext(null);
const defaultPallet = "treasury";

export function TreasuryProvider({ pallet = defaultPallet, children }) {
  return (
    <TreasuryContext.Provider value={{ pallet }}>
      {children}
    </TreasuryContext.Provider>
  );
}

export function useTreasuryPallet() {
  const { pallet } = useContext(TreasuryContext) || {};
  if (!pallet) {
    throw new Error("No treasury provider set when useTreasuryPallet");
  }

  return pallet;
}

export function useTreasuryPapiPallet() {
  const pallet = useTreasuryPallet();
  return upperFirst(pallet);
}

export function useTreasuryProposalListUrl(pallet) {
  return pallet === "communityTreasury"
    ? communityTreasuryProposalBaseUrl
    : treasuryProposalBaseUrl;
}
