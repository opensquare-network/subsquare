import React from "react";
import { usePost } from "next-common/context/post";
import useDemocracyReferendum from "next-common/context/democracy/referenda/status";
import DemocracyReferendumCallProvider from "next-common/context/democracy/referenda/call";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import useReferendumCall from "next-common/hooks/democracy/referendum/useReferendumCall";
import VotesBubbleViewTabs from "next-common/components/detail/detailMultiTabs/votesBubbleViewTabs";
import PostDetailTabs from "../tabs/postDetailTabs";
import tabsTooltipContentMap from "../tabs/tabsTooltipContentMap";
import { MigrationConditionalApiProvider } from "next-common/context/migration/conditionalApi";

const Metadata = dynamicClientOnly(() =>
  import("next-common/components/democracy/metadata"),
);
const Call = dynamicClientOnly(() =>
  import("next-common/components/democracy/call"),
);

export default function DemocracyReferendumTabs(props) {
  const { onchainData } = usePost();
  // Inline and preimage calls must use the same runtime at the proposal block.
  return (
    <MigrationConditionalApiProvider indexer={onchainData.indexer}>
      <ReferendumTabs {...props} />
    </MigrationConditionalApiProvider>
  );
}

function ReferendumTabs({ timelineData, votesBubble, kintsugi = false }) {
  const post = usePost();
  const data = post.onchainData;
  const { status } = useDemocracyReferendum();
  const { hash, call, shorten } = useReferendumCall(data, status);
  const callTab = (!kintsugi || call) && {
    value: "call",
    label: "Call",
    tooltip: tabsTooltipContentMap.call,
    content: (
      <DemocracyReferendumCallProvider hash={hash}>
        <Call call={call} hash={hash} shorten={shorten} onchainData={data} />
      </DemocracyReferendumCallProvider>
    ),
  };
  const votesTab = {
    lazy: true,
    value: "votes_bubble",
    label: "Votes Bubble",
    tooltip: tabsTooltipContentMap.votesBubble,
    content: (
      <div className="space-y-4">
        {!kintsugi && <VotesBubbleViewTabs />}
        {votesBubble}
      </div>
    ),
  };
  return (
    <PostDetailTabs
      leadingTabs={[callTab]}
      metadata={
        <Metadata
          proposer={post.proposer ?? post.authors?.[0]}
          hash={hash}
          status={status}
          onchainData={data}
        />
      }
      timelineData={timelineData}
      trailingTab={votesTab}
    />
  );
}
