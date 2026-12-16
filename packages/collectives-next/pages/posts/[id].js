import DiscussionDetailPage from "next-common/components/pages/components/discussion/detailPage";
import { getDiscussionServerSideProps } from "next-common/services/serverSide/discussion";

export default DiscussionDetailPage;
export const getServerSideProps = getDiscussionServerSideProps;
