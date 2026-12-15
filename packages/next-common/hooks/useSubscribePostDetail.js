import usePostApiPath from "next-common/context/post/usePostApiPath";
import { useDetailType } from "next-common/context/page";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import useIsDemocracyVoteFinished from "next-common/context/post/democracy/referendum/isVoteFinished";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { isNil } from "lodash-es";

export default function useSubscribePostDetail(postId) {
  const apiPath = usePostApiPath();
  const type = useDetailType();
  const voteFinished = useIsDemocracyVoteFinished();
  const isFinished =
    type === detailPageCategory.DEMOCRACY_REFERENDUM && voteFinished;
  const url = isNil(postId) ? null : `${apiPath}/${postId}`;

  useSubscribePost(url, isFinished);
}
