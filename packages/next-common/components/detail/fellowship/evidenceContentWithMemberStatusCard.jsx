import React from "react";
import { isNil } from "lodash-es";
import { useCoreFellowshipParams } from "next-common/context/collectives/collectives";
import { useReferendumFellowshipMember } from "next-common/context/post/fellowship/useReferendumFellowshipMember";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import FellowshipEvidenceMemberStatusCard from "next-common/components/collectives/core/evidenceContent/memberStatusCard";

function CurrentMemberStatusCard() {
  const { isLoading, member } = useReferendumFellowshipMember();
  const params = useCoreFellowshipParams();

  return (
    <FellowshipEvidenceMemberStatusCard
      isLoading={isLoading}
      member={member}
      params={params}
    />
  );
}

export default function EvidenceContentWithMemberStatusCard({ children }) {
  const votingFinishHeight = useReferendumVotingFinishHeight();

  return (
    <div className="mt-4 space-y-4">
      <hr />
      {isNil(votingFinishHeight) && <CurrentMemberStatusCard />}
      {children}
    </div>
  );
}
