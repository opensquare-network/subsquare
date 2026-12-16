import DiscussionDetailPage from "next-common/components/pages/components/discussion/detailPage";
import { getKintsugiDiscussionServerSideProps } from "next-common/services/serverSide/discussion";

export default function KintsugiDiscussion({ detail }) {
  return <DiscussionDetailPage detail={detail} allowSima />;
}

export const getServerSideProps = getKintsugiDiscussionServerSideProps;
