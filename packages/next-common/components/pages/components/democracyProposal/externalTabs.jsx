import React from "react";
import { useOnchainData } from "next-common/context/post";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import useExternalProposalTimeline from "next-common/hooks/democracy/proposal/useExternalProposalTimeline";
import DemocracyProposalTabs from "./detailTabs";

const Business = dynamicClientOnly(() => import("../external/business"));
const Metadata = dynamicClientOnly(() => import("../external/metadata"));
const Call = dynamicClientOnly(() => import("../external/call"));

export default function ExternalProposalTabs() {
  const external = useOnchainData();
  const timelineData = useExternalProposalTimeline();
  const call = external.preImage?.call ?? external.call;
  return (
    <DemocracyProposalTabs
      business={!!external.motions?.length && <Business external={external} />}
      call={
        call && (
          <Call
            call={call}
            shorten={external.preImage?.shorten}
            motionIndex={external.motionIndex}
            referendumIndex={external.referendumIndex}
          />
        )
      }
      metadata={<Metadata external={external} />}
      timelineData={timelineData}
    />
  );
}
