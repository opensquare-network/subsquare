import Profile from "next-common/components/profile";
import businessCategory from "next-common/utils/consts/business/category";

const postListLoaders = {
  [businessCategory.allianceMotions]: () =>
    import("./postList/allianceMotionsPostList"),
  [businessCategory.allianceAnnouncements]: () =>
    import("./postList/allianceAnnouncementsPostList"),
};

export default function CollectivesProfile() {
  return <Profile postListLoaders={postListLoaders} />;
}
