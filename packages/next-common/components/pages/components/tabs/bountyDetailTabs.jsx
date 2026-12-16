import React from "react";
import PostDetailTabs from "./postDetailTabs";
import { usePageProps } from "next-common/context/page";
import { useRouter } from "next/router";
import dynamic from "next/dynamic";

const BountyStatistics = dynamic(() => import("../bounty/bountyStatistics"), {
  loading: () => (
    <div role="status" className="text14Medium text-textSecondary">
      Loading statistics…
    </div>
  ),
});

export default function BountyDetailTabs({
  metadata,
  timelineData,
  ChildBountiesTable,
}) {
  const router = useRouter();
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
    // Keep direct links server-rendered without mounting hidden charts.
    lazy: router.query.tab !== "statistics",
    content: <BountyStatistics />,
  };

  return (
    <PostDetailTabs
      metadata={metadata}
      timelineData={timelineData}
      leadingTabs={[childTab]}
      trailingTab={statisticsTab}
    />
  );
}
