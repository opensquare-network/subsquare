import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import ReferendaVoteTag from "./referendaVoteTag";
import DemocracyReferendaVoteTag from "./democracyReferendaVoteTag";
import FellowshipReferendaVoteTag from "./fellowshipReferendaVoteTag";

export default function VoteTag() {
  const { voteTagKind } = useCommentBehavior();

  if (voteTagKind === "openGov") {
    return <ReferendaVoteTag />;
  } else if (voteTagKind === "democracy") {
    return <DemocracyReferendaVoteTag />;
  } else if (voteTagKind === "fellowship") {
    return <FellowshipReferendaVoteTag />;
  }

  return null;
}
