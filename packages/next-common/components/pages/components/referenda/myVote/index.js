import useDemocracyReferendum from "next-common/context/democracy/referenda/status";
import MyVoteOnFinishedDemocracyReferendum from "./finished";
import MyVoteOnActiveReferendum from "./active";
import PopupOpenStateProvider from "next-common/context/popup/switch";

export default function NewMyVote() {
  const { voteFinished } = useDemocracyReferendum();

  if (voteFinished) {
    return <MyVoteOnFinishedDemocracyReferendum />;
  } else {
    return (
      <PopupOpenStateProvider>
        <MyVoteOnActiveReferendum />
      </PopupOpenStateProvider>
    );
  }
}
