import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { isNil } from "lodash-es";

export default function useSubscribePostDetail(postId) {
  const apiPath = usePostApiPath();
  const url = isNil(postId) ? null : `${apiPath}/${postId}`;

  useSubscribePost(url, false);
}
