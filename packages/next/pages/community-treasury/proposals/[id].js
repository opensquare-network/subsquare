import TreasuryProposalDetailPage from "next-common/components/pages/components/treasuryProposal/detailPage";
import TreasuryProposalsDetailMultiTabs from "next-common/components/pages/components/tabs/treasuryProposalsDetailMultiTabs";
import { getTreasuryProposalServerSideProps } from "next-common/services/serverSide/treasuryProposal";
import treasuryPallets from "next-common/utils/treasury/pallets";

const pallet = treasuryPallets.community;

export default function ProposalPage({ detail }) {
  return (
    <TreasuryProposalDetailPage pallet={pallet} detail={detail}>
      <TreasuryProposalsDetailMultiTabs />
    </TreasuryProposalDetailPage>
  );
}

export const getServerSideProps = getTreasuryProposalServerSideProps(pallet);
