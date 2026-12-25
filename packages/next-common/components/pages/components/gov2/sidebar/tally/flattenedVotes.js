import { useState } from "react";
import { Button } from "./styled";
import { useReferendaVotes } from "next-common/context/referenda/votes";
import dynamicPopup from "next-common/lib/dynamic/popup";
import Tooltip from "next-common/components/tooltip";

const FlattenedVotesPopup = dynamicPopup(() => import("./flattenedVotesPopup"));

export default function FlattenedVotes() {
  const [showFlattenedVotes, setShowFlattenedVotes] = useState(false);
  const { allVotes, flatVotes } = useReferendaVotes();

  return (
    <>
      <Tooltip
        contentClassName="max-w-[240px]"
        content="Displays all individual votes equally, no grouping."
      >
        <Button onClick={() => setShowFlattenedVotes(true)}>Flattened</Button>
      </Tooltip>
      {showFlattenedVotes && (
        <FlattenedVotesPopup
          setShowVoteList={setShowFlattenedVotes}
          {...flatVotes}
          isLoadingVotes={allVotes == null}
        />
      )}
    </>
  );
}
