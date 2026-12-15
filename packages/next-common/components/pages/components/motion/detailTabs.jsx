import React, { useMemo } from "react";
import { usePost } from "next-common/context/post";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";
import { foldMotionVotes } from "next-common/utils/motion/timeline";
import { createMotionTimelineData } from "next-common/utils/pages/timeline/motion";
import { useCouncilMotionBusinessData } from "next-common/hooks/useCouncilMotionBusinessData";
import PostDetailTabs from "../tabs/postDetailTabs";
import tabsTooltipContentMap from "../tabs/tabsTooltipContentMap";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/collective/metadata"),
);
const CollectiveCall = dynamicClientOnly(() =>
  import("next-common/components/collective/call"),
);
const MultiKVList = dynamicClientOnly(() =>
  import("next-common/components/listInfo/multiKVList"),
);

export function MotionTabs({ business, createTimeline, timelineCount }) {
  const post = usePost();
  const motion = post.onchainData;
  const timeline = useMemo(
    () => foldMotionVotes(createTimeline(motion)),
    [createTimeline, motion],
  );
  const leadingTabs = [
    !!business.length && {
      value: "business",
      label: "Business",
      content: <MultiKVList title="Business" data={business} />,
    },
    motion.proposal && {
      value: "call",
      label: "Call",
      tooltip: tabsTooltipContentMap.call,
      content: (
        <MigrationConditionalApiProvider indexer={motion.indexer}>
          <CollectiveCall call={motion.proposal} />
        </MigrationConditionalApiProvider>
      ),
    },
  ];
  return (
    <PostDetailTabs
      leadingTabs={leadingTabs}
      indent={false}
      timelineData={timeline}
      timelineCount={timelineCount}
      metadata={
        <Metadata
          index={motion.index ?? post.motionIndex}
          proposer={motion.proposer ?? post.proposer}
          threshold={motion.threshold ?? motion.voting?.threshold}
          hash={motion.hash ?? post.hash}
        />
      }
    />
  );
}

export default function StandardMotionTabs() {
  const business = useCouncilMotionBusinessData();
  return (
    <MotionTabs business={business} createTimeline={createMotionTimelineData} />
  );
}
