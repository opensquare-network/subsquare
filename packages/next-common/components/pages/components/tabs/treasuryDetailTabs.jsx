import React from "react";
import Tabs from "next-common/components/tabs";
import { useRouter } from "next/router";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { useTimelineTabSwitch } from "next-common/hooks/useTabSwitch";
import tabsTooltipContentMap from "./tabsTooltipContentMap";

const Timeline = dynamicClientOnly(() =>
  import("next-common/components/timeline"),
);

export default function TreasuryDetailTabs({
  metadata,
  timelineData,
  indent = true,
  leadingTab,
  trailingTab,
}) {
  const router = useRouter();
  const { component: timeLineTabSwitch, isCompact } = useTimelineTabSwitch();
  const tabs = [
    leadingTab,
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
          <Timeline data={timelineData} indent={indent} compact={isCompact} />
        </div>
      ),
    },
    trailingTab,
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
