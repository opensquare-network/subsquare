import { createContext, useContext } from "react";
import PopupOpenStateProvider from "next-common/context/popup/switch";
import useVotingFor from "./useVotingFor";

const MyVoteContext = createContext(null);

export function useSharedMyReferendumVote() {
  return [useContext(MyVoteContext)];
}

export default function MyReferendumVoteProvider({
  trackId,
  address,
  children,
}) {
  const voting = useVotingFor(address, trackId);
  return (
    <PopupOpenStateProvider>
      <MyVoteContext.Provider value={voting}>{children}</MyVoteContext.Provider>
    </PopupOpenStateProvider>
  );
}
