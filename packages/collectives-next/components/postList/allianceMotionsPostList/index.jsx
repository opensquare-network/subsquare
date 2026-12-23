import PostList from "next-common/components/postList";
import AllianceMotionPostItem from "./postItem";

export default function AllianceMotionsPostList(props) {
  return (
    <PostList
      {...props}
      emptyLabel="Alliance Motions"
      PostItemComponent={AllianceMotionPostItem}
    />
  );
}
