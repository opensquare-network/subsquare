import React from "react";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { useOnchainData } from "next-common/context/post";
import useTreasuryTimelineData from "../treasuryProposal/useTimelineData";
import TreasuryDetailTabs from "./treasuryDetailTabs";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/treasury/proposal/metadata"),
);

export default function TreasuryProposalsDetailMultiTabs() {
  const proposal = useOnchainData();
  const timelineData = useTreasuryTimelineData(proposal);
  return (
    <TreasuryDetailTabs
      metadata={<Metadata treasuryProposal={proposal} />}
      timelineData={timelineData}
      indent={false}
    />
  );
}
