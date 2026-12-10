import businessCategory from "next-common/utils/consts/business/category";
import PostList from "..";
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
