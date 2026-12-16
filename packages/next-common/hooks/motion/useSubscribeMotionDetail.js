import { usePost } from "next-common/context/post";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import isMotionEnded from "next-common/utils/motion/isMotionEnded";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { getMotionDetailId } from "next-common/utils/motion/id";

export default function useSubscribeMotionDetail() {
  const post = usePost();
  const apiPath = usePostApiPath();
  const postId = getMotionDetailId(post);
  const url = postId == null ? null : `${apiPath}/${postId}`;

  useSubscribePost(url, isMotionEnded(post));
}
