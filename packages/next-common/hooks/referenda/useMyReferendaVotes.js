import { flatten } from "lodash-es";
import { useContextApi } from "next-common/context/api";
import {
  votingStatusSelector,
  myReferendaVotingSelector,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import { useMemo } from "react";
import { useSelector } from "react-redux";

export default function useMyReferendaVotes() {
  const api = useContextApi();
  const unavailable = !!api && !api.query?.convictionVoting;
  const voting = useSelector(myReferendaVotingSelector);
  const status = useSelector(votingStatusSelector);
  const myVotedReferenda = useMemo(() => {
    return flatten(
      voting.map((item) =>
        (item.votes || []).map((vote) => vote.referendumIndex),
      ),
    );
  }, [voting]);
  return {
    myVotedReferenda,
    isLoading: !unavailable && (status === "idle" || status === "loading"),
    failed: unavailable || status === "error",
  };
}
