import React from "react";
import { useOnchainData } from "next-common/context/post";
import useFellowshipVotes from "next-common/utils/hooks/fellowship/useFellowshipVotes";
import { FellowshipVotesContext } from "./fellowshipVotesContext";

export { useFellowshipVotesContext } from "./fellowshipVotesContext";

export default function FellowshipVotesProvider({ children }) {
  const { referendumIndex } = useOnchainData();
  const value = useFellowshipVotes(referendumIndex);
  return (
    <FellowshipVotesContext.Provider value={value}>
      {children}
    </FellowshipVotesContext.Provider>
  );
}
