import AnnouncementDetailPage from "next-common/components/pages/components/allianceAnnouncement/detailPage";
import { getPostDetailServerSideProps } from "next-common/services/serverSide/postDetail";
import { announcementConfig } from "next-common/utils/alliance/announcement";

export default AnnouncementDetailPage;
export const getServerSideProps =
  getPostDetailServerSideProps(announcementConfig);
