import { usePost } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import useIsBountyFinished from "./useIsBountyFinished";

export default function useSubscribeBountyDetail() {
  const { bountyIndex } = usePost();
  const apiPath = usePostApiPath();
  const isFinished = useIsBountyFinished();
  const url = bountyIndex == null ? null : `${apiPath}/${bountyIndex}`;
  useSubscribePost(url, isFinished);
}
