import Profile from "next-common/components/profile";
import businessCategory from "next-common/utils/consts/business/category";
import AllianceAnnouncementsPostList from "./postList/allianceAnnouncementsPostList";
import AllianceMotionsPostList from "./postList/allianceMotionsPostList";

const postListByCategory = {
  [businessCategory.allianceMotions]: AllianceMotionsPostList,
  [businessCategory.allianceAnnouncements]: AllianceAnnouncementsPostList,
};

export default function CollectivesProfile() {
  return <Profile postListByCategory={postListByCategory} />;
}
