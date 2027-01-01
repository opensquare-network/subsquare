import PostList from "next-common/components/postList";
import AllianceAnnouncementPostItem from "./postItem";

export default function AllianceAnnouncementsPostList(props) {
  return (
    <PostList
      {...props}
      emptyLabel="Alliance Announcements"
      emptyMessage="No Alliance announcements found"
      PostItemComponent={AllianceAnnouncementPostItem}
    />
  );
}
