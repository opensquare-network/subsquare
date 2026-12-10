import businessCategory from "next-common/utils/consts/business/category";
import PostList from "next-common/components/postList";
import AllianceMotionPostItem from "./postItem";

export default function AllianceMotionsPostList(props) {
  return (
    <PostList
      {...props}
      category={businessCategory.allianceMotions}
      PostItemComponent={AllianceMotionPostItem}
    />
  );
}
