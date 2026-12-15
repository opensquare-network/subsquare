import TreasuryTipDetailPage from "next-common/components/pages/components/tip/detailPage";
import { getTreasuryTipServerSideProps } from "next-common/services/serverSide/treasuryTip";

export default TreasuryTipDetailPage;
export const getServerSideProps = getTreasuryTipServerSideProps;
