import { usePost } from "next-common/context/post";
import { useArticleActions } from "../context/articleActions";
import { detailPageCategory } from "next-common/utils/consts/business/category";

export default function useShouldUseSimaPostEdit() {
  const post = usePost();
  const { supportSima } = useArticleActions();

  if (!supportSima) {
    return false;
  }

  if (post?.refToPost?.postType === detailPageCategory.POST) {
    return post?.refToPost?.dataSource === "sima";
  }

  return true;
}
