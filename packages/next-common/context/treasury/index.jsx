import React, { createContext, useContext } from "react";
import treasuryPallets, {
  getTreasuryPapiPallet,
} from "next-common/utils/treasury/pallets";
import {
  treasuryProposalBaseUrl,
  communityTreasuryProposalBaseUrl,
} from "next-common/utils/postBaseUrl";

const TreasuryContext = createContext(null);

export function TreasuryProvider({
  pallet = treasuryPallets.standard,
  children,
}) {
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
  return getTreasuryPapiPallet(useTreasuryPallet());
}

export function useTreasuryProposalListUrl(pallet) {
  return pallet === treasuryPallets.community
    ? communityTreasuryProposalBaseUrl
    : treasuryProposalBaseUrl;
}
