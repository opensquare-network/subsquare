import Tabs from "next-common/components/tabs";
import { useRouter } from "next/router";
import { useMemo } from "react";
import { useReferendumInfo } from "next-common/hooks/referenda/useReferendumInfo";
import { useOnchainData } from "next-common/context/post";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { useTimelineTabSwitch } from "next-common/hooks/useTabSwitch";
import { useReferendumTimelineData } from "next-common/hooks/pages/timelineData";
import tabsTooltipContentMap from "./tabsTooltipContentMap";
import { useChain, useChainSettings } from "next-common/context/chain";
import { isCollectivesChain } from "next-common/utils/chain";
import ReferendumCallTab from "./referendumCallTab";

const Gov2ReferendumMetadata = dynamicClientOnly(() =>
  import("next-common/components/gov2/referendum/metadata"),
);

const Timeline = dynamicClientOnly(() =>
  import("next-common/components/timeline"),
);

const DetailCurveChart = dynamicClientOnly(() =>
  import(
    "next-common/components/charts/thresholdCurve/fellowshipCurveChart/detailCurveChart"
  ),
);

export default function FellowshipReferendaDetailMultiTabs() {
  const chain = useChain();
  const { enablePapi } = useChainSettings();
  const isCollectives = isCollectivesChain(chain);
  const router = useRouter();
  const info = useReferendumInfo();
  const onchainData = useOnchainData();
  const proposal = onchainData?.proposal ?? {};

  const { component: timeLineTabSwitchComponent, isCompact } =
    useTimelineTabSwitch();
  const timelineData = useReferendumTimelineData();
  const indexer = onchainData?.indexer;
  const proposalIndexer = proposal?.indexer || onchainData?.indexer;
  const proposalCall = proposal?.call;
  const proposalInline = proposal?.inline;

  const { tabs, activeTabValue } = useMemo(() => {
    const activeTabValue =
      router.query.tab ||
      (proposalCall || proposalInline ? "call" : "metadata");
    const tabs = [
      ...(proposalCall || proposalInline
        ? [
            {
              lazy: true,
              value: "call",
              label: "Call",
              tooltip: tabsTooltipContentMap.call,
              content: (
                <ReferendumCallTab
                  enablePapi={enablePapi}
                  indexer={indexer}
                  proposalIndexer={proposalIndexer}
                />
              ),
            },
          ]
        : []),
      {
        lazy: activeTabValue !== "metadata",
        value: "metadata",
        label: "Metadata",
        tooltip: tabsTooltipContentMap.metadata,
        content: (
          <Gov2ReferendumMetadata info={info} pallet="fellowshipReferenda" />
        ),
      },
      {
        lazy: activeTabValue !== "timeline",
        value: "timeline",
        label: "Timeline",
        activeCount: timelineData?.length,
        content: (
          <div>
            {timeLineTabSwitchComponent}
            <Timeline data={timelineData} compact={isCompact} />
          </div>
        ),
      },
      ...(isCollectives
        ? [
            {
              lazy: true,
              value: "curves",
              label: "Curves",
              content: <DetailCurveChart />,
            },
          ]
        : []),
    ];
    return { tabs, activeTabValue };
  }, [
    proposalCall,
    proposalInline,
    indexer,
    proposalIndexer,
    enablePapi,
    info,
    timelineData,
    timeLineTabSwitchComponent,
    isCompact,
    router.query.tab,
    isCollectives,
  ]);

  function handleTabClick(tab) {
    router.replace(
      {
        query: {
          id: router.query.id,
          tab: tab.value,
        },
      },
      null,
      { shallow: true },
    );
  }

  return (
    <div>
      <Tabs
        activeTabValue={activeTabValue}
        onTabClick={handleTabClick}
        tabs={tabs}
      />
    </div>
  );
}
