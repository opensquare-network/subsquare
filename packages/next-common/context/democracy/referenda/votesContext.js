import { createContext, useContext } from "react";

export const DemocracyVotesContext = createContext(null);

export function useDemocracyReferendumVotes() {
  return useContext(DemocracyVotesContext);
}
