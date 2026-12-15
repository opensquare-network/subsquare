import React from "react";
import Tabs from "next-common/components/tabs";
import { useRouter } from "next/router";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { usePageProps } from "next-common/context/page";
import { useTimelineTabSwitch } from "next-common/hooks/useTabSwitch";
import tabsTooltipContentMap from "./tabsTooltipContentMap";
import BountyStatistics from "next-common/components/pages/components/bounty/bountyStatistics";
import ChildBountiesContext from "next-common/components/pages/components/bounty/bountyStatistics/proposalsPopup/context";

const Timeline = dynamicClientOnly(() =>
  import("next-common/components/timeline"),
);

export default function BountyDetailTabs({
  metadata,
  timelineData,
  ChildBountiesTable,
  fetchChildBounties,
}) {
  const router = useRouter();
  const { childBounties, statistics } = usePageProps();
  const { component: timeLineTabSwitch, isCompact } = useTimelineTabSwitch();
  const tabs = [
    childBounties?.total > 0 && {
      value: "child_bounties",
      label: "Child Bounties",
      activeCount: childBounties.total,
      content: <ChildBountiesTable childBounties={childBounties} />,
    },
    {
      value: "metadata",
      label: "Metadata",
      tooltip: tabsTooltipContentMap.metadata,
      content: metadata,
    },
    {
      value: "timeline",
      label: "Timeline",
      activeCount: timelineData.length,
      content: (
        <div>
          {timeLineTabSwitch}
          <Timeline data={timelineData} compact={isCompact} />
        </div>
      ),
    },
    statistics && {
      value: "statistics",
      label: "Statistics",
      content: (
        <ChildBountiesContext.Provider value={fetchChildBounties}>
          <BountyStatistics />
        </ChildBountiesContext.Provider>
      ),
    },
  ].filter(Boolean);

  function handleTabClick(tab) {
    router.replace({ query: { id: router.query.id, tab: tab.value } }, null, {
      shallow: true,
    });
  }

  return (
    <div>
      <Tabs
        activeTabValue={router.query.tab || tabs[0].value}
        onTabClick={handleTabClick}
        tabs={tabs}
      />
    </div>
  );
}
