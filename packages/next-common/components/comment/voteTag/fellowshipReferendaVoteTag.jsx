import React from "react";
import { useAddressVotesData } from "next-common/hooks/useAddressVotesData";
import { useComment } from "../context";
import { StandardVoteTagWithTooltipContent } from "./referendaVoteTag";

export default function FellowshipReferendaVoteTag() {
  const comment = useComment();
  const { getProposerVote } = useAddressVotesData();
  const vote = getProposerVote?.(comment.proposer);

  if (!vote) {
    return null;
  }

  return (
    <StandardVoteTagWithTooltipContent
      vote={{ aye: vote.isAye }}
      tooltipContent={`Votes: ${vote.votes}`}
    />
  );
}
