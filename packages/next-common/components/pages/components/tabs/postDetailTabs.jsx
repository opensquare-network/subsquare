import React from "react";
import Tabs from "next-common/components/tabs";
import { useRouter } from "next/router";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { useTimelineTabSwitch } from "next-common/hooks/useTabSwitch";
import tabsTooltipContentMap from "./tabsTooltipContentMap";

const Timeline = dynamicClientOnly(() =>
  import("next-common/components/timeline"),
);

export default function PostDetailTabs({
  metadata,
  timelineData,
  timelineCount = timelineData.length,
  indent = true,
  leadingTabs = [],
  trailingTab,
}) {
  const router = useRouter();
  const { component: timeLineTabSwitch, isCompact } = useTimelineTabSwitch();
  const tabs = [
    ...leadingTabs,
    metadata && {
      value: "metadata",
      label: "Metadata",
      tooltip: tabsTooltipContentMap.metadata,
      content: metadata,
    },
    {
      value: "timeline",
      label: "Timeline",
      activeCount: timelineCount,
      content: (
        <div>
          {timeLineTabSwitch}
          <Timeline data={timelineData} indent={indent} compact={isCompact} />
        </div>
      ),
    },
    trailingTab,
  ].filter(Boolean);
  const activeTabValue =
    tabs.find((tab) => tab.value === router.query.tab)?.value ?? tabs[0].value;
  const tabsWithLazy = tabs.map((tab) => ({
    ...tab,
    lazy: tab.lazy ?? tab.value !== activeTabValue,
  }));

  function handleTabClick(tab) {
    router.replace({ query: { id: router.query.id, tab: tab.value } }, null, {
      shallow: true,
    });
  }

  return (
    <div>
      <Tabs
        activeTabValue={activeTabValue}
        onTabClick={handleTabClick}
        tabs={tabsWithLazy}
      />
    </div>
  );
}
