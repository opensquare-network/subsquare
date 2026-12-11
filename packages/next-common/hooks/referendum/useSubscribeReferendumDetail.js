import usePostApiPath from "next-common/context/post/usePostApiPath";
import useReferendumVotingFinishHeight from "next-common/context/post/referenda/useReferendumVotingFinishHeight";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import { isNil } from "lodash-es";

export default function useSubscribeReferendumDetail(referendumIndex) {
  const apiPath = usePostApiPath();
  const votingFinishHeight = useReferendumVotingFinishHeight();
  const url = isNil(referendumIndex)
    ? null
    : `${apiPath}/${referendumIndex}`;

  useSubscribePost(url, !isNil(votingFinishHeight));
}
