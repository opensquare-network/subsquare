import { useDemocracyReferendumVotes } from "next-common/context/democracy/referenda/votesContext";
import useMyVotes from "next-common/components/myReferendumVote/useMyVotes";
import MyVoteCommon from "next-common/components/myReferendumVote";
import { Democracy } from "next-common/components/profile/votingHistory/common";

export default function MyVoteOnFinishedDemocracyReferendum() {
  const { allVotes } = useDemocracyReferendumVotes();
  const votes = useMyVotes(allVotes);

  //  Here we don't show remove my vote operation on finished referendum
  return (
    <MyVoteCommon
      votesManagementPath={`/votes?type=${Democracy}`}
      votes={votes}
      hasOnchainVote={false}
    />
  );
}
