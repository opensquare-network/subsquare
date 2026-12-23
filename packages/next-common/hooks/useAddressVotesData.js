import { createContext, useContext } from "react";

export const emptyVotesLookup = { getVote: () => null };
const AddressVotesContext = createContext(emptyVotesLookup);
export const AddressVotesProvider = AddressVotesContext.Provider;

export function useAddressVotesData() {
  return useContext(AddressVotesContext);
}

export function useGetAddressVotesDataFn() {
  return useAddressVotesData().getVote;
}
