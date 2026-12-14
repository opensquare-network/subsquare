import { usePost } from "next-common/context/post";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import useIsTreasuryProposalFinished from "./useIsTreasuryProposalFinished";

export default function useSubscribeTreasuryProposalDetail() {
  const { proposalIndex } = usePost();
  const apiPath = usePostApiPath();
  const isFinished = useIsTreasuryProposalFinished();
  const url = proposalIndex == null ? null : `${apiPath}/${proposalIndex}`;
  useSubscribePost(url, isFinished);
}
