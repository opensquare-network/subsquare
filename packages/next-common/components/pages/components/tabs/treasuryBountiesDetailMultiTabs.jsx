import React from "react";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { usePost } from "next-common/context/post";
import useBountyTimelineData from "../bounty/useBountyTimelineData";
import { fetchBountyChildBounties } from "../bounty/bountyStatistics/proposalsPopup/context";
import BountyDetailTabs from "./bountyDetailTabs";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/treasury/bounty/metadata"),
);
const ChildBountiesTable = dynamicClientOnly(() =>
  import("next-common/components/pages/components/bounty/childBountiesTable"),
);

export default function TreasuryBountiesDetailMultiTabs() {
  const { bountyIndex, onchainData } = usePost();
  const timelineData = useBountyTimelineData(onchainData);
  return (
    <BountyDetailTabs
      metadata={
        <Metadata
          id={bountyIndex}
          meta={onchainData.meta}
          address={onchainData.address}
        />
      }
      timelineData={timelineData}
      ChildBountiesTable={ChildBountiesTable}
      fetchChildBounties={fetchBountyChildBounties}
    />
  );
}
