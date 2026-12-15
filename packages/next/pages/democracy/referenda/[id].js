import { useMemo } from "react";
import { useOnchainData } from "next-common/context/post";
import DemocracyReferendumDetailPage from "next-common/components/pages/components/democracyReferendum/detailPage";
import DemocracyReferendumTabs from "next-common/components/pages/components/democracyReferendum/detailTabs";
import ReferendumNavigation from "next-common/components/detail/navigation/ReferendumNavigation";
import Vote from "next-common/components/pages/components/referenda/vote";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { getReferendumTimeline } from "next-common/utils/democracy/referendum/timeline";
import { getDemocracyReferendumServerSideProps } from "next-common/services/serverSide/democracyReferendum";

const VotesBubble = dynamicClientOnly(() =>
  import("next-common/components/democracy/referendum/votesBubble"),
);

function ReferendumTabs() {
  const { timeline } = useOnchainData();
  const timelineData = useMemo(
    () => getReferendumTimeline(timeline),
    [timeline],
  );
  return (
    <DemocracyReferendumTabs
      timelineData={timelineData}
      votesBubble={<VotesBubble />}
    />
  );
}

export default function ReferendumPage({ detail }) {
  return (
    <DemocracyReferendumDetailPage
      detail={detail}
      Vote={Vote}
      navigation={<ReferendumNavigation />}
    >
      <ReferendumTabs />
    </DemocracyReferendumDetailPage>
  );
}

export const getServerSideProps = getDemocracyReferendumServerSideProps;
