import { useOnchainData } from "next-common/context/post";
import React from "react";
import { useSelector } from "react-redux";
import { votesUnavailableSelector } from "next-common/store/reducers/referenda/votes/selectors";
import { useReferendumInfo } from "next-common/hooks/referenda/useReferendumInfo";
import VotesBubbleViewTabs from "next-common/components/detail/detailMultiTabs/votesBubbleViewTabs";
import Tabs from "next-common/components/tabs";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import useOgTrackerReferendumDetail from "next-common/hooks/referenda/useOgTrackerReferendumDetail";
import { isPolkadotChain } from "next-common/utils/chain";
import { useChain, useChainSettings } from "next-common/context/chain";
import Chains from "next-common/utils/consts/chains";
import { useRouter } from "next/router";
import { useTimelineTabSwitch } from "next-common/hooks/useTabSwitch";
import { useReferendumTimelineData } from "next-common/hooks/pages/timelineData";
import tabsTooltipContentMap from "./tabsTooltipContentMap";
import ReferendumCallTab from "./referendumCallTab";

const ProposalAddress = dynamicClientOnly(() =>
  import("next-common/components/statistics/referenda/proposalAddress"),
);
const Gov2ReferendumMetadata = dynamicClientOnly(() =>
  import("next-common/components/gov2/referendum/metadata"),
);
const Timeline = dynamicClientOnly(() =>
  import("next-common/components/timeline"),
);
const Gov2ReferendaVotesBubble = dynamicClientOnly(() =>
  import("next-common/components/gov2/referendum/votesBubble"),
);
const ReferendumReport = dynamicClientOnly(() => import("../referenda/report"));
const CurvesChartTab = dynamicClientOnly(() =>
  import("../referenda/curvesChartTab"),
);

export default function ReferendumDetailMultiTabs() {
  const chain = useChain();
  const { enablePapi } = useChainSettings();
  const hasVotesViewTabs = ![Chains.kintsugi, Chains.interlay].includes(chain);
  const router = useRouter();

  const info = useReferendumInfo();
  const onchainData = useOnchainData();
  const proposal = onchainData?.proposal ?? {};
  const proposalIndexer = proposal?.indexer || onchainData?.indexer;
  const referendumDetailForOGTrack = useOgTrackerReferendumDetail();
  const { component: timeLineTabSwitchComponent, isCompact } =
    useTimelineTabSwitch();
  const timelineData = useReferendumTimelineData();
  const indexer = onchainData?.indexer;
  const votesError = useSelector(votesUnavailableSelector) && (
    <div role="status" className="text-textTertiary">
      Failed to load votes.
    </div>
  );

  const activeTabValue =
    router.query.tab || (proposal?.call ? "call" : "metadata");
  const tabs = [
    ...(proposal?.call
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
      content: <Gov2ReferendumMetadata info={info} />,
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
    {
      // NOTE: must have `lazy` flag
      lazy: true,
      value: "votes_bubble",
      label: "Votes Bubble",
      tooltip: tabsTooltipContentMap.votesBubble,
      content: votesError || (
        <div className="space-y-4">
          {hasVotesViewTabs && <VotesBubbleViewTabs />}
          <Gov2ReferendaVotesBubble />
        </div>
      ),
    },
    {
      lazy: true,
      value: "curves",
      label: "Curves",
      content: (
        <div className="space-y-4">
          <CurvesChartTab />
        </div>
      ),
    },
    {
      lazy: true,
      value: "statistics",
      label: "Statistics",
      content: votesError || (
        <div className="space-y-4">
          <ProposalAddress />
        </div>
      ),
    },
    ...(isPolkadotChain(chain) && referendumDetailForOGTrack.detail
      ? [
          {
            value: "report",
            label: "Report",
            lazy: true,
            tooltip: tabsTooltipContentMap.report,
            content: (
              <div className="space-y-4">
                <ReferendumReport detail={referendumDetailForOGTrack.detail} />
              </div>
            ),
          },
        ]
      : []),
  ];

  function onTabClick(tab) {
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
        tabs={tabs}
        activeTabValue={activeTabValue}
        onTabClick={onTabClick}
      />
    </div>
  );
}
