import DemocracyProposalDetailPage from "next-common/components/pages/components/democracyProposal/detailPage";
import StandardPublicProposalTabs from "next-common/components/pages/components/democracyProposal/publicTabs";
import DemocracyProposalNavigation from "next-common/components/detail/navigation/democracyProposal";
import { DemocracyProposalTag } from "next-common/components/tags/state/democracy";
import { publicProposalConfig } from "next-common/utils/democracy/proposal/detailConfig";
import { getPostDetailServerSideProps } from "next-common/services/serverSide/postDetail";

export default function PublicProposalPage({ detail }) {
  return (
    <DemocracyProposalDetailPage
      config={publicProposalConfig}
      detail={detail}
      navigation={<DemocracyProposalNavigation />}
      StatusTag={DemocracyProposalTag}
    >
      <StandardPublicProposalTabs />
    </DemocracyProposalDetailPage>
  );
}

export const getServerSideProps =
  getPostDetailServerSideProps(publicProposalConfig);
