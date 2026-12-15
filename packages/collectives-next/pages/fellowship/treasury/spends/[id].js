import TreasurySpendDetailPage from "next-common/components/pages/components/treasurySpend/detailPage";
import { getTreasurySpendServerSideProps } from "next-common/services/serverSide/treasurySpend";
import treasuryPallets from "next-common/utils/treasury/pallets";

const pallet = treasuryPallets.fellowship;

export default function SpendPage({ detail }) {
  return <TreasurySpendDetailPage pallet={pallet} detail={detail} />;
}

export const getServerSideProps = getTreasurySpendServerSideProps(pallet);
