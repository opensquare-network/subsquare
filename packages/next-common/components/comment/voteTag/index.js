import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import ReferendaVoteTag from "./referendaVoteTag";
import DemocracyReferendaVoteTag from "./democracyReferendaVoteTag";
import { isKintsugiChain } from "next-common/utils/chain";
import { useChain } from "next-common/context/chain";
import KintDemocracyReferendaVoteTag from "./kintDemocracyReferendaVoteTag";
import FellowshipReferendaVoteTag from "./fellowshipReferendaVoteTag";

export default function VoteTag() {
  const { voteTagKind } = useCommentBehavior();
  const chain = useChain();

  if (voteTagKind === "openGov") {
    return <ReferendaVoteTag />;
  } else if (voteTagKind === "democracy") {
    if (isKintsugiChain(chain)) {
      return <KintDemocracyReferendaVoteTag />;
    }
    return <DemocracyReferendaVoteTag />;
  } else if (voteTagKind === "fellowship") {
    return <FellowshipReferendaVoteTag />;
  }

  return null;
}
