import { usePost } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { getChildBountyDetailId } from "next-common/utils/viewfuncs/treasury/childBounty";
import useIsChildBountyFinished from "./useIsChildBountyFinished";

export default function useSubscribeChildBountyDetail() {
  const id = getChildBountyDetailId(usePost());
  const apiPath = usePostApiPath();
  const isFinished = useIsChildBountyFinished();
  useSubscribePost(id == null ? null : `${apiPath}/${id}`, isFinished);
}
