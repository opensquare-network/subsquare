import Profile from "next-common/components/profile";

const postListLoaders = {
  "alliance/motions": () => import("./postList/allianceMotionsPostList"),
  "alliance/announcements": () =>
    import("./postList/allianceAnnouncementsPostList"),
};

export default function CollectivesProfile() {
  return <Profile postListLoaders={postListLoaders} />;
}
