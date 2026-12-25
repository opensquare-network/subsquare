import { createContext, useContext } from "react";

export const emptyFellowshipVotes = { allAye: [], allNay: [] };
export const FellowshipVotesContext = createContext({
  votes: emptyFellowshipVotes,
  isLoading: false,
  failed: true,
});

export function useFellowshipVotesContext() {
  return useContext(FellowshipVotesContext);
}
