import businessCategory from "next-common/utils/consts/business/category";
import PostList from "..";
import AllianceAnnouncementPostItem from "./postItem";

export default function AllianceAnnouncementsPostList(props) {
  return (
    <PostList
      {...props}
      category={businessCategory.allianceAnnouncements}
      PostItemComponent={AllianceAnnouncementPostItem}
    />
  );
}
