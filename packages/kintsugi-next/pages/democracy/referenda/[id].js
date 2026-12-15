import { useMemo } from "react";
import { useOnchainData } from "next-common/context/post";
import { usePageProps } from "next-common/context/page";
import DemocracyReferendumDetailPage from "next-common/components/pages/components/democracyReferendum/detailPage";
import DemocracyReferendumTabs from "next-common/components/pages/components/democracyReferendum/detailTabs";
import { KintsugiReferendumNavigation } from "next-common/components/detail/navigation/ReferendumNavigation";
import Vote from "components/referenda/vote";
import VotesBubble from "components/referenda/votesBubble";
import { getDemocracyTimelineData } from "utils/timeline/democracyUtil";
import { getReferendumTimeline } from "next-common/utils/democracy/referendum/timeline";
import sortTimeline from "next-common/utils/timeline/sort";
import { getKintsugiReferendumServerSideProps } from "next-common/services/serverSide/democracyReferendum";

function KintsugiReferendumTabs() {
  const { timeline } = useOnchainData();
  const { publicProposal } = usePageProps();
  const proposalTimeline = publicProposal?.onchainData?.timeline;
  const timelineData = useMemo(
    () =>
      sortTimeline([
        ...getDemocracyTimelineData(proposalTimeline ?? []),
        ...getReferendumTimeline(timeline),
      ]),
    [proposalTimeline, timeline],
  );
  return (
    <DemocracyReferendumTabs
      kintsugi
      timelineData={timelineData}
      votesBubble={<VotesBubble />}
    />
  );
}

export default function ReferendumPage({ detail }) {
  return (
    <DemocracyReferendumDetailPage
      kintsugi
      detail={detail}
      Vote={Vote}
      navigation={<KintsugiReferendumNavigation />}
    >
      <KintsugiReferendumTabs />
    </DemocracyReferendumDetailPage>
  );
}

export const getServerSideProps = getKintsugiReferendumServerSideProps;
