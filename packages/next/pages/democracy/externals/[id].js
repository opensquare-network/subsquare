import DemocracyProposalDetailPage from "next-common/components/pages/components/democracyProposal/detailPage";
import ExternalProposalTabs from "next-common/components/pages/components/democracyProposal/externalTabs";
import ExternalNavigation from "next-common/components/detail/navigation/external";
import ExternalProposalPending from "next-common/components/pages/components/external/checkUnFinalized";
import { DemocracyExternalTag } from "next-common/components/tags/state/democracy";
import { externalProposalConfig } from "next-common/utils/democracy/proposal/detailConfig";
import { getPostDetailServerSideProps } from "next-common/services/serverSide/postDetail";

export default function ExternalProposalPage({ detail }) {
  return (
    <DemocracyProposalDetailPage
      config={externalProposalConfig}
      detail={detail}
      navigation={<ExternalNavigation />}
      StatusTag={DemocracyExternalTag}
      Pending={ExternalProposalPending}
    >
      <ExternalProposalTabs />
    </DemocracyProposalDetailPage>
  );
}

export const getServerSideProps = getPostDetailServerSideProps(
  externalProposalConfig,
);
