import React from "react";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import useTreasuryChildBountiesTimelineData from "next-common/hooks/pages/timelineData/useTreasuryChildBountiesTimelineData";
import ChildBountyDetailTabs from "./childBountyDetailTabs";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/treasury/bounty/metadata"),
);

export default function TreasuryChildBountiesDetailMultiTabs() {
  const timelineData = useTreasuryChildBountiesTimelineData();
  return (
    <ChildBountyDetailTabs Metadata={Metadata} timelineData={timelineData} />
  );
}
