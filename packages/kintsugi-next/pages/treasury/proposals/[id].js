import { backendApi } from "next-common/services/nextApi";
import { useOnchainData } from "next-common/context/post";
import TreasuryProposalDetailPage from "next-common/components/pages/components/treasuryProposal/detailPage";
import DetailMultiTabs from "next-common/components/detail/detailMultiTabs";
import dynamicClientOnly from "next-common/lib/dynamic/clientOnly";
import { getTreasuryProposalServerSideProps } from "next-common/services/serverSide/treasuryProposal";
import treasuryPallets from "next-common/utils/treasury/pallets";

const pallet = treasuryPallets.standard;
const Timeline = dynamicClientOnly(() =>
  import("components/treasuryProposal/timeline"),
);
const Metadata = dynamicClientOnly(() =>
  import("next-common/components/treasury/proposal/metadata"),
);

function ProposalTabs() {
  const proposal = useOnchainData();
  return (
    <DetailMultiTabs
      metadata={<Metadata treasuryProposal={proposal} />}
      timeline={<Timeline treasuryProposal={proposal} />}
    />
  );
}

export default function ProposalPage({ detail }) {
  return (
    <TreasuryProposalDetailPage pallet={pallet} detail={detail}>
      <ProposalTabs />
    </TreasuryProposalDetailPage>
  );
}

export const getServerSideProps = getTreasuryProposalServerSideProps(
  pallet,
  async () => {
    const { result: summary } = await backendApi.fetch("overview/summary");
    return { summary: summary ?? {} };
  },
);
