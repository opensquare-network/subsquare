import React from "react";
import TreasuryDetailTabs from "./treasuryDetailTabs";
import { usePageProps } from "next-common/context/page";
import BountyStatistics from "next-common/components/pages/components/bounty/bountyStatistics";
import ChildBountiesContext from "next-common/components/pages/components/bounty/bountyStatistics/proposalsPopup/context";

export default function BountyDetailTabs({
  metadata,
  timelineData,
  ChildBountiesTable,
  fetchChildBounties,
}) {
  const { childBounties, statistics } = usePageProps();
  const childTab = childBounties?.total > 0 && {
    value: "child_bounties",
    label: "Child Bounties",
    activeCount: childBounties.total,
    content: <ChildBountiesTable childBounties={childBounties} />,
  };
  const statisticsTab = statistics && {
    value: "statistics",
    label: "Statistics",
    content: (
      <ChildBountiesContext.Provider value={fetchChildBounties}>
        <BountyStatistics />
      </ChildBountiesContext.Provider>
    ),
  };

  return (
    <TreasuryDetailTabs
      metadata={metadata}
      timelineData={timelineData}
      leadingTab={childTab}
      trailingTab={statisticsTab}
    />
  );
}
