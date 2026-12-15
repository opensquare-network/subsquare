import DemocracyProposalDetailPage from "next-common/components/pages/components/democracyProposal/detailPage";
import { KintsugiDemocracyProposalNavigation } from "next-common/components/detail/navigation/democracyProposal";
import { publicProposalConfig } from "next-common/utils/democracy/proposal/detailConfig";
import { getKintsugiProposalServerSideProps } from "next-common/services/serverSide/democracyProposal";
import KintsugiPublicProposalTabs from "components/publicProposal/tabs";

export default function PublicProposalPage({ detail }) {
  return (
    <DemocracyProposalDetailPage
      config={publicProposalConfig}
      detail={detail}
      navigation={<KintsugiDemocracyProposalNavigation />}
    >
      <KintsugiPublicProposalTabs />
    </DemocracyProposalDetailPage>
  );
}

export const getServerSideProps = getKintsugiProposalServerSideProps;
