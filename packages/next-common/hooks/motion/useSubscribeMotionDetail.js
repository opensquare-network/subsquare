import { usePost } from "next-common/context/post";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { isMotionEnded } from "next-common/utils";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { isNil } from "lodash-es";

export default function useSubscribeMotionDetail(postId) {
  const post = usePost();
  const apiPath = usePostApiPath();
  const url = isNil(postId) ? null : `${apiPath}/${postId}`;

  useSubscribePost(url, isMotionEnded(post?.onchainData));
}
