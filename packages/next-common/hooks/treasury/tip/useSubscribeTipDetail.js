import { usePost } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { getTipDetailId } from "next-common/utils/treasury/tip/id";

export default function useSubscribeTipDetail(finished) {
  const id = getTipDetailId(usePost());
  const apiPath = usePostApiPath();
  useSubscribePost(id ? `${apiPath}/${id}` : null, finished);
}
