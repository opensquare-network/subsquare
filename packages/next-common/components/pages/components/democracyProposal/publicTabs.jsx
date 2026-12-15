import React from "react";
import { useOnchainData } from "next-common/context/post";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import usePublicProposalTimeline from "next-common/hooks/democracy/proposal/usePublicProposalTimeline";
import DemocracyProposalTabs from "./detailTabs";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/publicProposal/metadata"),
);
const Call = dynamicClientOnly(() =>
  import("next-common/components/publicProposal/call"),
);

export function PublicProposalTabs({ business, timelineData }) {
  const proposal = useOnchainData();
  const call = proposal.preImage?.call ?? proposal.call;
  return (
    <DemocracyProposalTabs
      business={business}
      call={
        call && (
          <Call
            call={call}
            shorten={proposal.preImage?.shorten}
            proposalIndex={proposal.proposalIndex}
            referendumIndex={proposal.referendumIndex}
          />
        )
      }
      metadata={<Metadata publicProposal={proposal} />}
      timelineData={timelineData}
    />
  );
}

export default function StandardPublicProposalTabs() {
  const timelineData = usePublicProposalTimeline();
  return <PublicProposalTabs timelineData={timelineData} />;
}
