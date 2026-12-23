import React from "react";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import ReferendaVoteTag from "./referendaVoteTag";
import FellowshipReferendaVoteTag from "./fellowshipReferendaVoteTag";

export default function VoteTag() {
  const { voteTagKind } = useCommentBehavior();

  if (voteTagKind === "openGov" || voteTagKind === "democracy") {
    return <ReferendaVoteTag allowSplitAbstain={voteTagKind === "openGov"} />;
  } else if (voteTagKind === "fellowship") {
    return <FellowshipReferendaVoteTag />;
  }

  return null;
}
