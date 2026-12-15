import React, { useMemo } from "react";
import { useOnchainData } from "next-common/context/post";
import { usePageProps } from "next-common/context/page";
import { PublicProposalTabs } from "next-common/components/pages/components/democracyProposal/publicTabs";
import sortTimeline from "next-common/utils/timeline/sort";
import { getDemocracyTimelineData } from "utils/timeline/democracyUtil";
import { getReferendumTimeline } from "next-common/utils/democracy/referendum/timeline";
import Business from "./business";

export default function KintsugiPublicProposalTabs() {
  const { timeline, treasuryProposals } = useOnchainData();
  const { referendum } = usePageProps();
  const referendumTimeline = referendum?.onchainData?.timeline;
  const timelineData = useMemo(
    () =>
      sortTimeline([
        ...getDemocracyTimelineData(timeline ?? []),
        ...getReferendumTimeline(referendumTimeline),
      ]),
    [timeline, referendumTimeline],
  );
  return (
    <PublicProposalTabs
      business={
        !!treasuryProposals?.length && (
          <Business treasuryProposals={treasuryProposals} />
        )
      }
      timelineData={timelineData}
    />
  );
}
