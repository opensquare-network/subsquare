import useQueryVoteActions from "./useQueryVoteActions";
import { useOnchainData } from "next-common/context/post";
import { useMemo } from "react";

export default function useFellowshipReferendaActions() {
  const { referendumIndex } = useOnchainData();
  const {
    loading,
    voteActions = [],
    failed,
    retry,
  } = useQueryVoteActions(referendumIndex);
  const maxImpactVotes = useMaxImpactVotes(voteActions);

  const data = useMemo(
    () =>
      voteActions.map((item) => {
        return {
          ...item,
          formatData: formatVoteActionData(item),
          maxImpactVotes,
        };
      }),
    [maxImpactVotes, voteActions],
  );
  return { loading, voteActions: data, failed, retry };
}

const formatVoteActionData = ({ type, who, data: { vote, preVote } }) => {
  const getActionName = () => {
    if (type !== 1) {
      return "";
    }
    if (preVote && preVote.isAye !== vote.isAye) {
      return "Change Vote";
    }
    return "Vote";
  };

  const getTally = () => {
    if (preVote && preVote.isAye === vote.isAye) {
      return 0;
    }
    return vote.votes;
  };

  return {
    account: who,
    actionName: getActionName(),
    isAye: vote.isAye,
    tally: getTally(),
  };
};

const useMaxImpactVotes = (voteActions) => {
  const maxImpactVotes = useMemo(
    () =>
      voteActions.reduce((result, item) => {
        if (!item.data.preVote) {
          return result + item.data.vote.votes;
        }
        return result;
      }, 0),
    [voteActions],
  );
  return maxImpactVotes;
};
