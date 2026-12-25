import { useMemo, useState } from "react";
import { useReferendaVotes } from "next-common/context/referenda/votes";
import { Button } from "./styled";
import { sortTotalVotes } from "next-common/utils/democracy/votes/passed/common";
import dynamicPopup from "next-common/lib/dynamic/popup";
import Tooltip from "next-common/components/tooltip";

const NestedVotesPopup = dynamicPopup(() => import("./nestedVotesPopup"));

export default function NestedVotes() {
  const [showNestedVotes, setShowNestedVotes] = useState(false);
  const { allVotes, nestedVotes } = useReferendaVotes();
  const { allAye, allNay, allAbstain } = nestedVotes;

  const directAyes = useMemo(
    () => sortTotalVotes(allAye.filter((v) => !v.isDelegating)),
    [allAye],
  );
  const directNays = useMemo(
    () => sortTotalVotes(allNay.filter((v) => !v.isDelegating)),
    [allNay],
  );

  return (
    <>
      <Tooltip
        contentClassName="max-w-[240px]"
        content="Groups votes by delegate or multisig, showing hierarchy."
      >
        <Button onClick={() => setShowNestedVotes(true)}>Nested</Button>
      </Tooltip>

      {showNestedVotes && (
        <NestedVotesPopup
          allAye={directAyes}
          allNay={directNays}
          allAbstain={allAbstain}
          setShowVoteList={setShowNestedVotes}
          isLoadingVotes={allVotes == null}
        />
      )}
    </>
  );
}
