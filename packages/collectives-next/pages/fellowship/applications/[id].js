import FellowshipApplicationDetailPage from "next-common/components/fellowship/applications/detail";
import { getOffChainPostServerSideProps } from "next-common/services/serverSide/offChainPostDetail";
import { applicationConfig } from "next-common/utils/fellowship/application/detailConfig";

export default FellowshipApplicationDetailPage;
export const getServerSideProps =
  getOffChainPostServerSideProps(applicationConfig);
