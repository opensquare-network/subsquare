import usePostApiPath from "next-common/context/post/usePostApiPath";
import useIsProposalFinished from "next-common/hooks/proposal/useIsProposalFinished";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { isNil } from "lodash-es";

export default function useSubscribePostDetail(postId) {
  const apiPath = usePostApiPath();
  const isFinished = useIsProposalFinished();
  const url = isNil(postId) ? null : `${apiPath}/${postId}`;

  useSubscribePost(url, isFinished);
}
