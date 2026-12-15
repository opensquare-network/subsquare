import React from "react";
import { useOnchainData } from "next-common/context/post";
import DemocracyReferendumCallProvider from "next-common/context/democracy/referenda/call";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import PostDetailTabs from "../tabs/postDetailTabs";
import tabsTooltipContentMap from "../tabs/tabsTooltipContentMap";

export default function DemocracyProposalTabs({
  business,
  call,
  metadata,
  timelineData,
}) {
  const { indexer } = useOnchainData();
  const leadingTabs = [
    business && { value: "business", label: "Business", content: business },
    call && {
      value: "call",
      label: "Call",
      tooltip: tabsTooltipContentMap.call,
      content: (
        <MigrationConditionalApiProvider indexer={indexer}>
          <DemocracyReferendumCallProvider>
            {call}
          </DemocracyReferendumCallProvider>
        </MigrationConditionalApiProvider>
      ),
    },
  ];
  return (
    <PostDetailTabs
      metadata={metadata}
      timelineData={timelineData}
      leadingTabs={leadingTabs}
    />
  );
}
