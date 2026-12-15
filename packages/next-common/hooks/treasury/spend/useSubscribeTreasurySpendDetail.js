import { usePost } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import useIsTreasurySpendFinished from "./useIsTreasurySpendFinished";

export default function useSubscribeTreasurySpendDetail() {
  const { index } = usePost();
  const apiPath = usePostApiPath();
  const isFinished = useIsTreasurySpendFinished();
  useSubscribePost(index == null ? null : `${apiPath}/${index}`, isFinished);
}
