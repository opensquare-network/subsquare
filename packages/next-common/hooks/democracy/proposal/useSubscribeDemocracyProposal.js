import { usePost, usePostResource } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";

export default function useSubscribeDemocracyProposal(finished) {
  const post = usePost();
  const { getId } = usePostResource().capabilities.democracyProposal;
  const apiPath = usePostApiPath();
  const id = getId(post);
  useSubscribePost(id == null ? null : `${apiPath}/${id}`, finished);
}
