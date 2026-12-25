// used on finished referenda detail page

import { useReferendaVotes } from "next-common/context/referenda/votes";
import useMyVotes from "next-common/components/myReferendumVote/useMyVotes";
import MyVoteCommon from "next-common/components/myReferendumVote";
import { Referenda } from "next-common/components/profile/votingHistory/common";

export default function MyVoteOnFinishedReferendum() {
  const { allVotes } = useReferendaVotes();
  const votes = useMyVotes(allVotes);

  //  Here we don't show remove my vote operation on finished referendum
  return (
    <MyVoteCommon
      votesManagementPath={`/votes?type=${Referenda}`}
      votes={votes}
      hasOnchainVote={false}
    />
  );
}
