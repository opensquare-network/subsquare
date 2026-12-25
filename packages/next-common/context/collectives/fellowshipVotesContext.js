import { createContext, useContext } from "react";

// Ambassador shares the sidebar, but has no Fellowship vote source.
export const emptyFellowshipVotes = { allAye: [], allNay: [] };
export const FellowshipVotesContext = createContext({
  votes: emptyFellowshipVotes,
  isLoading: false,
  failed: true,
});

export function useFellowshipVotesContext() {
  return useContext(FellowshipVotesContext);
}
