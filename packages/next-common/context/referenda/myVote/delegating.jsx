import { createContext, useContext } from "react";
import useVotingFor from "./useVotingFor";

const TargetVoteContext = createContext(null);

export function useSharedDelegatingTargetReferendumVote() {
  return [useContext(TargetVoteContext)];
}

export default function MyReferendumDelegatingTargetVoteProvider({
  trackId,
  target,
  children,
}) {
  const voting = useVotingFor(target, trackId);
  return (
    <TargetVoteContext.Provider value={voting}>
      {children}
    </TargetVoteContext.Provider>
  );
}
