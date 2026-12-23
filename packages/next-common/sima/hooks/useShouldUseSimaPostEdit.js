import { usePost } from "next-common/context/post";
import { useArticleActions } from "../context/articleActions";
import { isLinkedToOffChainDiscussion } from "../actions/common";

export default function useShouldUseSimaPostEdit() {
  const post = usePost();
  const { supportSima } = useArticleActions();

  if (!supportSima) {
    return false;
  }

  return !isLinkedToOffChainDiscussion(post ?? {});
}
