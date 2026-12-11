import { createContext, useContext } from "react";
import referendaPallets from "next-common/utils/referendum/pallets";

export { referendaPallets };

const ReferendaPalletContext = createContext();

export default ReferendaPalletContext;

export function ReferendaPalletProvider({ children, pallet = "referenda" }) {
  return (
    <ReferendaPalletContext.Provider value={{ pallet }}>
      {children}
    </ReferendaPalletContext.Provider>
  );
}

export function useReferendaPallet() {
  const context = useContext(ReferendaPalletContext);
  if (!context) {
    throw new Error(
      "useReferendaPallet must be used within ReferendaPalletProvider",
    );
  }

  const { pallet } = context;
  return pallet;
}
