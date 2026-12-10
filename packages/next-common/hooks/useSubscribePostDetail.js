import { useDetailType } from "next-common/context/page";
import useIsProposalFinished from "next-common/hooks/proposal/useIsProposalFinished";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { toApiType } from "next-common/utils/viewfuncs";
import { isNil } from "lodash-es";

export default function useSubscribePostDetail(postId) {
  const type = useDetailType();
  const isFinished = useIsProposalFinished();
  const url = isNil(postId) ? null : `${toApiType(type)}/${postId}`;

  useSubscribePost(url, isFinished);
}
